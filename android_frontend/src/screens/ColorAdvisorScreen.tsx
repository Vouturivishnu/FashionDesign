import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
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
import { runColorAdvisorAnalysis } from '../services/api';
import { COLORS, RADIUS } from '../theme';
import { ColorAnalysis, VtonItem } from '../types/models';

interface Props {
  onApplyColorTo3D: (hex: string, zone: 'top' | 'bottom', colorName: string) => void;
  onUsePersonInTryOn: (person: VtonItem) => void;
}

export function ColorAdvisorScreen({ onApplyColorTo3D, onUsePersonInTryOn }: Props) {
  const [previewUri, setPreviewUri] = useState('');
  const [busy, setBusy] = useState(false);
  const [analysis, setAnalysis] = useState<ColorAnalysis | null>(null);
  const [savedItem, setSavedItem] = useState<VtonItem | null>(null);
  const [errMsg, setErrMsg] = useState('');

  const handleCapture = async (camera: boolean) => {
    setErrMsg('');
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrMsg('Camera permission denied.');
          return;
        }
      }
      const res = camera
        ? await ImagePicker.launchCameraAsync({ quality: 0.85, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, base64: true });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setPreviewUri(asset.uri);
      if (!asset.base64) {
        setErrMsg('Could not read portrait image data.');
        return;
      }
      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      setBusy(true);
      const result = await runColorAdvisorAnalysis({ dataUrl });
      setAnalysis(result.analysis);
      if (result.savedItem) setSavedItem(result.savedItem);
    } catch (e: any) {
      setErrMsg(e?.message || 'Skin-tone color analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>CIE L*a*b* Colour Advisor</Text>
      <Text style={styles.sub}>
        Capture a selfie or upload a portrait. Our FashnHumanParser + colorimetric engine computes ITA°, undertone, and flattering shirt &amp; trouser palettes.
      </Text>

      <View style={styles.previewBox}>
        {previewUri ? (
          <Image source={{ uri: previewUri }} style={styles.previewImg} resizeMode="contain" />
        ) : (
          <Text style={styles.dim}>Tap Start Camera or Upload Portrait</Text>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TouchableOpacity style={styles.btnPrimary} onPress={() => handleCapture(true)} disabled={busy}>
          <Text style={styles.btnPrimaryTxt}>Take Photo (Camera)</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnSec} onPress={() => handleCapture(false)} disabled={busy}>
          <Text style={styles.btnSecTxt}>Upload Portrait</Text>
        </TouchableOpacity>
      </View>

      {busy && <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 10 }} />}
      {errMsg ? <Text style={styles.err}>{errMsg}</Text> : null}

      {analysis && (
        <View style={{ gap: 12 }}>
          <View style={styles.summaryCard}>
            <View style={[styles.skinBox, { backgroundColor: analysis.skin_hex }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.seasonTitle}>{analysis.season}</Text>
              <Text style={styles.seasonMeta}>
                Tone: {analysis.depth} · Undertone: {analysis.undertone} · ITA {analysis.ita_degrees}°
              </Text>
            </View>
            {savedItem && (
              <TouchableOpacity
                style={styles.tryBtn}
                onPress={() =>
                  onUsePersonInTryOn({ ...savedItem, url: resolveMediaUrl(savedItem.url, 'vton') })
                }
              >
                <Text style={styles.tryBtnTxt}>Try-On →</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.secLbl}>BEST SHIRT / TOP COLOURS</Text>
          {analysis.top_colors.map(c => (
            <View key={c.hex} style={styles.swatchCard}>
              <View style={[styles.dot, { backgroundColor: c.hex }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.swatchTitle}>{c.name} ({c.hex})</Text>
                <Text style={styles.swatchReason}>{c.reason}</Text>
              </View>
              <TouchableOpacity style={styles.applyBtn} onPress={() => onApplyColorTo3D(c.hex, 'top', c.name)}>
                <Text style={styles.applyTxt}>Apply 3D</Text>
              </TouchableOpacity>
            </View>
          ))}

          <Text style={styles.secLbl}>BEST TROUSER / BOTTOM COLOURS</Text>
          {analysis.bottom_colors.map(c => (
            <View key={c.hex} style={styles.swatchCard}>
              <View style={[styles.dot, { backgroundColor: c.hex }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.swatchTitle}>{c.name} ({c.hex})</Text>
                <Text style={styles.swatchReason}>{c.reason}</Text>
              </View>
              <TouchableOpacity style={styles.applyBtn} onPress={() => onApplyColorTo3D(c.hex, 'bottom', c.name)}>
                <Text style={styles.applyTxt}>Apply 3D</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, gap: 12, paddingBottom: 32 },
  title: { color: '#fff', fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12.5, lineHeight: 18 },
  previewBox: { height: 240, backgroundColor: '#07090d', borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  previewImg: { width: '100%', height: '100%' },
  dim: { color: COLORS.textDim, fontSize: 12 },
  btnPrimary: { flex: 1, backgroundColor: COLORS.primary, borderRadius: RADIUS.sm, paddingVertical: 12, alignItems: 'center' },
  btnPrimaryTxt: { color: '#090b0f', fontWeight: '800', fontSize: 13 },
  btnSec: { flex: 1, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.sm, paddingVertical: 12, alignItems: 'center' },
  btnSecTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },
  err: { color: COLORS.danger, fontSize: 12 },
  summaryCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 12 },
  skinBox: { width: 42, height: 42, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  seasonTitle: { color: '#fff', fontSize: 14.5, fontWeight: '800' },
  seasonMeta: { color: COLORS.textMuted, fontSize: 11.5, marginTop: 2 },
  tryBtn: { backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  tryBtnTxt: { color: '#090b0f', fontWeight: '800', fontSize: 11.5 },
  secLbl: { color: COLORS.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, marginTop: 4 },
  swatchCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 10 },
  dot: { width: 28, height: 28, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  swatchTitle: { color: '#fff', fontSize: 12.5, fontWeight: '700' },
  swatchReason: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  applyBtn: { backgroundColor: 'rgba(56,189,248,0.16)', borderWidth: 1, borderColor: COLORS.primary, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  applyTxt: { color: COLORS.primary, fontWeight: '700', fontSize: 11.5 },
});
