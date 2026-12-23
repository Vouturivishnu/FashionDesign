import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { resolveMediaUrl } from '../config';
import {
  deleteVtonImage,
  fetchVtonStatusAndData,
  pollVtonJob,
  restoreVtonPhotos,
  runVtonPreprocess,
  startVtonTryOnJob,
  uploadVtonImage,
} from '../services/api';
import { COLORS, RADIUS } from '../theme';
import { VtonBackendStatus, VtonItem } from '../types/models';

interface Props {
  preselectedGarment: VtonItem | null;
  preselectedPhotoType?: 'model' | 'flat-lay';
  preselectedCategory?: string;
  preselectedPerson?: VtonItem | null;
  onSendToStudio: () => void;
}

export function TryOnScreen({
  preselectedGarment,
  preselectedPhotoType,
  preselectedCategory,
  preselectedPerson,
  onSendToStudio,
}: Props) {
  const [status, setStatus] = useState<VtonBackendStatus | null>(null);
  const [sourceTag, setSourceTag] = useState<'fashn-vton' | 'php'>('fashn-vton');
  const [persons, setPersons] = useState<VtonItem[]>([]);
  const [garments, setGarments] = useState<VtonItem[]>([]);
  const [outputs, setOutputs] = useState<VtonItem[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<VtonItem | null>(null);
  const [selectedGarment, setSelectedGarment] = useState<VtonItem | null>(null);

  const [mode, setMode] = useState<'instant' | 'fast' | 'quality'>('fast');
  const [category, setCategory] = useState<string>('tops');
  const [photoType, setPhotoType] = useState<'model' | 'flat-lay'>('model');
  const [busy, setBusy] = useState(false);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [localHidden, setLocalHidden] = useState<string[]>([]);
  const [progressText, setProgressText] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const loadData = async (overrideHidden?: string[]) => {
    try {
      const res = await fetchVtonStatusAndData();
      setStatus(res.status);
      setSourceTag(res.source);
      setHiddenCount(res.hiddenCount || 0);
      const hidden = new Set(overrideHidden ?? localHidden);
      const all = [...res.examples, ...res.uploads].filter(i => !hidden.has(i.id));
      const pList = all.filter(i => i.role === 'person' || !i.role);
      const gList = all.filter(i => i.role === 'garment' || !i.role);
      setPersons(pList);
      setGarments(gList);
      setOutputs((res.outputs || []).filter(o => !hidden.has(o.id || o.url)));
      if (!selectedPerson || hidden.has(selectedPerson.id)) setSelectedPerson(pList[0] || null);
      if (!selectedGarment || hidden.has(selectedGarment.id)) {
        const first = gList[0] || null;
        setSelectedGarment(first);
        if (first?.category) setCategory(first.category);
        if (first?.photo_type === 'flat-lay') {
          setPhotoType('flat-lay');
        } else if (first?.photo_type === 'model') {
          setPhotoType('model');
        }
      }
    } catch (e: any) {
      setErrMsg(e?.message || 'Unable to load FASHN VTON items.');
    }
  };

  const handleRemovePhoto = async (item: VtonItem, role: 'person' | 'garment' | 'output') => {
    const id = item.id || item.url;
    if (!id) return;
    const nextHidden = Array.from(new Set([...localHidden, id]));
    setLocalHidden(nextHidden);
    if (role === 'person') {
      const rem = persons.filter(x => x.id !== id);
      setPersons(rem);
      if (selectedPerson?.id === id) setSelectedPerson(rem[0] || null);
    } else if (role === 'garment') {
      const rem = garments.filter(x => x.id !== id);
      setGarments(rem);
      if (selectedGarment?.id === id) setSelectedGarment(rem[0] || null);
    } else {
      setOutputs(prev => prev.filter(x => (x.id || x.url) !== id));
    }
    try {
      await deleteVtonImage(id);
      setHiddenCount(c => c + 1);
    } catch {
      // Offline/PHP fallback keeps photo hidden in local state
    }
  };

  const handleRestorePhotos = async () => {
    setLocalHidden([]);
    try {
      await restoreVtonPhotos();
    } catch {
      // Ignore when offline
    }
    await loadData([]);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (preselectedGarment) {
      setSelectedGarment(preselectedGarment);
      setGarments(prev => (prev.some(x => x.id === preselectedGarment.id) ? prev : [preselectedGarment, ...prev]));
    }
    if (preselectedPhotoType) setPhotoType(preselectedPhotoType);
    if (preselectedCategory) setCategory(preselectedCategory);
  }, [preselectedGarment, preselectedPhotoType, preselectedCategory]);

  useEffect(() => {
    if (preselectedPerson) {
      setSelectedPerson(preselectedPerson);
      setPersons(prev => (prev.some(x => x.id === preselectedPerson.id) ? prev : [preselectedPerson, ...prev]));
    }
  }, [preselectedPerson]);

  const pickPhoto = async (kind: 'person' | 'garment', fromCamera: boolean) => {
    setErrMsg('');
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrMsg('Camera permission is required to capture your photo.');
          return;
        }
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.85, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, base64: true });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (!asset.base64) {
        setErrMsg('Could not read base64 image bytes from selected photo.');
        return;
      }
      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      setProgressText(`Uploading ${kind} photo to FASHN VTON...`);
      const uploaded = await uploadVtonImage({
        filename: asset.fileName || `${kind}_${Date.now()}.jpg`,
        dataUrl,
        kind,
      });
      await loadData();
      if (kind === 'person') setSelectedPerson(uploaded);
      else {
        setSelectedGarment(uploaded);
        setPhotoType('flat-lay');
      }
      setProgressText(`Uploaded ${uploaded.name}`);
    } catch (e: any) {
      setErrMsg(e?.message || 'Photo upload failed.');
    }
  };

  const handlePreprocess = async () => {
    if (!selectedPerson || !selectedGarment) {
      setErrMsg('Select both a Person and a Garment first.');
      return;
    }
    setErrMsg('');
    setBusy(true);
    setProgressText('Running 864×576 DWPose & FashnHumanParser...');
    try {
      const out = await runVtonPreprocess({
        personId: selectedPerson.id,
        garmentId: selectedGarment.id,
        category,
      });
      setResultUrl(resolveMediaUrl(out.personPoseUrl, 'vton'));
      setProgressText('Preprocessed to 864×576 cleanly!');
    } catch (e: any) {
      setErrMsg(e?.message || 'Preprocessing failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedPerson || !selectedGarment) {
      setErrMsg('Select both a Person and a Garment first.');
      return;
    }
    if (!status?.ready_for_inference) {
      setErrMsg('FASHN VTON (:8766) server is offline or still loading. Tap Server to check host IP.');
      return;
    }
    setErrMsg('');
    setBusy(true);
    setProgressText(`Starting FASHN VTON v1.5 (${mode})...`);
    try {
      const { jobId } = await startVtonTryOnJob({
        personId: selectedPerson.id,
        garmentId: selectedGarment.id,
        mode,
        category,
        garmentPhotoType: photoType,
        numTimesteps: mode === 'fast' ? 8 : 20,
        seed: 42,
      });

      let finished = false;
      while (!finished) {
        await new Promise(r => setTimeout(r, 1200));
        const job = await pollVtonJob(jobId);
        setProgressText(`${job.stage} · ${job.elapsed_seconds}s`);
        if (job.status === 'done') {
          finished = true;
          if (job.images?.[0]?.url) {
            const base = resolveMediaUrl(job.images[0].url, 'vton');
            const sep = base.includes('?') ? '&' : '?';
            setResultUrl(`${base}${sep}t=${Date.now()}`);
          }
          setProgressText(`Generated in ${job.elapsed_seconds}s (${job.device || mode})`);
          await loadData();
        } else if (job.status === 'error') {
          throw new Error(job.error || 'VTON generation failed.');
        }
      }
    } catch (e: any) {
      setErrMsg(e?.message || 'Try-On failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={[styles.banner, status?.ready_for_inference ? styles.bannerOk : styles.bannerWarn]}>
        <Text style={styles.bannerTxt}>
          {status?.ready_for_inference
            ? `FASHN VTON v1.5 Ready (${status.device}) · Fast / Instant HD active`
            : `Backend mode: ${sourceTag} · Start FASHN VTON (:8766) for TryOnPipeline`}
        </Text>
      </View>

      {/* Selected Pair Preview */}
      <View style={styles.pairRow}>
        <View style={styles.pairCard}>
          <Text style={styles.cardLbl}>PERSON</Text>
          {selectedPerson ? (
            <Image source={{ uri: resolveMediaUrl(selectedPerson.url, 'vton') }} style={styles.previewImg} resizeMode="contain" />
          ) : (
            <View style={styles.emptyImg}><Text style={styles.dimTxt}>Pick Person</Text></View>
          )}
          <View style={styles.pickRow}>
            <TouchableOpacity style={styles.smallBtn} onPress={() => pickPhoto('person', true)}>
              <Text style={styles.smallBtnTxt}>Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallBtn} onPress={() => pickPhoto('person', false)}>
              <Text style={styles.smallBtnTxt}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.pairCard}>
          <Text style={styles.cardLbl}>GARMENT</Text>
          {selectedGarment ? (
            <Image source={{ uri: resolveMediaUrl(selectedGarment.url, 'vton') }} style={[styles.previewImg, { backgroundColor: '#f3f4f6' }]} resizeMode="contain" />
          ) : (
            <View style={styles.emptyImg}><Text style={styles.dimTxt}>Pick Garment</Text></View>
          )}
          <View style={styles.pickRow}>
            <TouchableOpacity style={styles.smallBtn} onPress={() => pickPhoto('garment', false)}>
              <Text style={styles.smallBtnTxt}>Upload</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallAccent} onPress={onSendToStudio}>
              <Text style={styles.smallAccentTxt}>3D Capture</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Thumbnails */}
      <View style={styles.secRow}>
        <Text style={styles.secLbl}>PERSON PORTRAITS</Text>
        {(hiddenCount > 0 || localHidden.length > 0) && (
          <TouchableOpacity style={styles.restoreChip} onPress={handleRestorePhotos}>
            <Text style={styles.restoreChipTxt}>Restore removed</Text>
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {persons.map(p => (
          <View key={p.id} style={[styles.thumb, selectedPerson?.id === p.id && styles.thumbActive]}>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => setSelectedPerson(p)}>
              <Image source={{ uri: resolveMediaUrl(p.url, 'vton') }} style={styles.thumbImg} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.thumbDel} onPress={() => handleRemovePhoto(p, 'person')}>
              <Text style={styles.thumbDelTxt}>×</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      <View style={styles.secRow}>
        <Text style={styles.secLbl}>GARMENTS</Text>
        {(hiddenCount > 0 || localHidden.length > 0) && (
          <TouchableOpacity style={styles.restoreChip} onPress={handleRestorePhotos}>
            <Text style={styles.restoreChipTxt}>Restore removed</Text>
          </TouchableOpacity>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {garments.map(g => (
          <View key={g.id} style={[styles.thumb, { backgroundColor: '#f3f4f6' }, selectedGarment?.id === g.id && styles.thumbActive]}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => {
                setSelectedGarment(g);
                if (g.category) setCategory(g.category);
                const lowerName = `${g.name || ''} ${g.url || ''} ${g.id || ''}`.toLowerCase();
                const isFlat = g.photo_type === 'flat-lay' || (!g.photo_type && (lowerName.includes('3d_') || lowerName.includes('flat')));
                setPhotoType(isFlat ? 'flat-lay' : 'model');
              }}
            >
              <Image source={{ uri: resolveMediaUrl(g.url, 'vton') }} style={styles.thumbImg} resizeMode="contain" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.thumbDel} onPress={() => handleRemovePhoto(g, 'garment')}>
              <Text style={styles.thumbDelTxt}>×</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      {/* Controls */}
      <View style={styles.card}>
        <Text style={styles.secLbl}>MODE</Text>
        <View style={styles.pillRow}>
          {([
            ['fast', 'Fast HD (~8s)'],
            ['instant', 'Instant Pose-Warp (~5s)'],
            ['quality', 'Full CFG (864×576)'],
          ] as const).map(([val, lbl]) => (
            <TouchableOpacity key={val} style={[styles.pill, mode === val && styles.pillActive]} onPress={() => setMode(val)}>
              <Text style={[styles.pillTxt, mode === val && styles.pillTxtActive]}>{lbl}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.secLbl}>CATEGORY &amp; PHOTO TYPE</Text>
        <View style={styles.pillRow}>
          {(['tops', 'full-outfit', 'bottoms', 'one-pieces'] as const).map(c => (
            <TouchableOpacity key={c} style={[styles.pill, category === c && styles.pillActive]} onPress={() => setCategory(c)}>
              <Text style={[styles.pillTxt, category === c && styles.pillTxtActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
          {([
            ['model', 'Model Worn'],
            ['flat-lay', 'Flat-Lay / 3D'],
          ] as const).map(([pt, lbl]) => (
            <TouchableOpacity key={pt} style={[styles.pill, photoType === pt && styles.pillActive]} onPress={() => setPhotoType(pt)}>
              <Text style={[styles.pillTxt, photoType === pt && styles.pillTxtActive]}>{lbl}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <TouchableOpacity style={styles.runBtn} onPress={handleGenerate} disabled={busy}>
            {busy ? <ActivityIndicator color="#090b0f" /> : <Text style={styles.runBtnTxt}>Generate Virtual Try-On</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.prepBtn} onPress={handlePreprocess} disabled={busy}>
            <Text style={styles.prepBtnTxt}>Pose/Mask</Text>
          </TouchableOpacity>
        </View>

        {progressText ? <Text style={styles.progTxt}>{progressText}</Text> : null}
        {errMsg ? <Text style={styles.errTxt}>{errMsg}</Text> : null}
      </View>

      {/* Output Stage */}
      <View style={styles.outputBox}>
        {resultUrl ? (
          <Image source={{ uri: resultUrl }} style={styles.outputImg} resizeMode="contain" />
        ) : (
          <Text style={styles.dimTxt}>Select Person + Garment and tap Generate Virtual Try-On</Text>
        )}
      </View>

      {outputs.length > 0 && (
        <>
          <Text style={styles.secLbl}>RECENT FASHN VTON OUTPUTS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {outputs.map(o => (
              <View key={o.id} style={styles.thumb}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => setResultUrl(resolveMediaUrl(o.url, 'vton'))}>
                  <Image source={{ uri: resolveMediaUrl(o.url, 'vton') }} style={styles.thumbImg} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.thumbDel} onPress={() => handleRemovePhoto(o, 'output')}>
                  <Text style={styles.thumbDelTxt}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  banner: { borderRadius: RADIUS.sm, padding: 10, borderWidth: 1 },
  bannerOk: { backgroundColor: 'rgba(52,211,153,0.1)', borderColor: 'rgba(52,211,153,0.35)' },
  bannerWarn: { backgroundColor: 'rgba(251,191,36,0.1)', borderColor: 'rgba(251,191,36,0.35)' },
  bannerTxt: { color: '#d1fae5', fontSize: 12, fontWeight: '600' },
  pairRow: { flexDirection: 'row', gap: 10 },
  pairCard: { flex: 1, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 10, gap: 8 },
  cardLbl: { color: COLORS.textMuted, fontSize: 10.5, fontWeight: '800' },
  previewImg: { width: '100%', height: 155, borderRadius: 8, backgroundColor: '#07090d' },
  emptyImg: { height: 155, borderRadius: 8, backgroundColor: '#07090d', justifyContent: 'center', alignItems: 'center' },
  dimTxt: { color: COLORS.textDim, fontSize: 12, textAlign: 'center', paddingHorizontal: 14 },
  pickRow: { flexDirection: 'row', gap: 6 },
  smallBtn: { flex: 1, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 6, paddingVertical: 7, alignItems: 'center' },
  smallBtnTxt: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  smallAccent: { flex: 1, backgroundColor: 'rgba(56,189,248,0.18)', borderWidth: 1, borderColor: COLORS.primary, borderRadius: 6, paddingVertical: 7, alignItems: 'center' },
  smallAccentTxt: { color: COLORS.primary, fontSize: 11.5, fontWeight: '800' },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secLbl: { color: COLORS.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  restoreChip: { backgroundColor: 'rgba(56,189,248,0.12)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.35)', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 },
  restoreChipTxt: { color: COLORS.primary, fontSize: 10.5, fontWeight: '700' },
  thumb: { width: 64, height: 82, borderRadius: 8, overflow: 'hidden', borderWidth: 1.5, borderColor: COLORS.borderStrong, backgroundColor: '#07090d', position: 'relative' },
  thumbActive: { borderColor: COLORS.primary, borderWidth: 2 },
  thumbImg: { width: '100%', height: '100%' },
  thumbDel: { position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(15,23,42,0.85)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  thumbDelTxt: { color: '#fff', fontSize: 12, fontWeight: '800', lineHeight: 15 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 12, gap: 10 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  pillActive: { backgroundColor: 'rgba(56,189,248,0.18)', borderColor: COLORS.primary },
  pillTxt: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '600' },
  pillTxtActive: { color: '#fff' },
  runBtn: { flex: 1, backgroundColor: '#fff', borderRadius: RADIUS.sm, paddingVertical: 12, alignItems: 'center' },
  runBtnTxt: { color: '#090b0f', fontWeight: '800', fontSize: 13 },
  prepBtn: { backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.sm, paddingHorizontal: 14, justifyContent: 'center' },
  prepBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 12 },
  progTxt: { color: COLORS.success, fontSize: 12, fontWeight: '600' },
  errTxt: { color: COLORS.danger, fontSize: 12 },
  outputBox: { height: 320, backgroundColor: '#07090d', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.borderStrong, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  outputImg: { width: '100%', height: '100%' },
});
