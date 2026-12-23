import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  createCustomTailor,
  createUserOrder,
  fetchTailorsDirectory,
} from '../services/api';
import {
  DEFAULT_TAILORS,
  SIZE_PRESETS,
  calculateGarmentDesignPrice,
} from '../services/pricing';
import { COLORS, RADIUS } from '../theme';
import { SavedDesign, TailorDirectoryItem, UserSession } from '../types/models';

const FIT_OPTIONS = ['Slim Tailored', 'Regular Classic', 'Relaxed / Streetwear Boxy'];
const CATEGORIES = ['ALL', 'Shirts', 'Outerwear', 'Couture', 'Denim'];

interface Props {
  user: UserSession;
  activeDesign: Partial<SavedDesign>;
  onOrderCreated: () => Promise<void>;
}

export function SelectTailorScreen({ user, activeDesign, onOrderCreated }: Props) {
  const [tailors, setTailors] = useState<TailorDirectoryItem[]>(DEFAULT_TAILORS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_TAILORS[0].id);
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [fit, setFit] = useState<string>('Regular Classic');
  const [sizePreset, setSizePreset] = useState<string>('M');
  const [chest, setChest] = useState('98');
  const [waist, setWaist] = useState('84');
  const [shoulder, setShoulder] = useState('45');
  const [length, setLength] = useState('71');
  const [contact, setContact] = useState(user.phone || user.email || '');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newShop, setNewShop] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newFee, setNewFee] = useState('₹999');

  const loadDirectory = async () => {
    try {
      const res = await fetchTailorsDirectory();
      const workshops = res.defaultTailors.length ? res.defaultTailors : DEFAULT_TAILORS;
      const merged = [...workshops, ...res.customTailors];
      setTailors(merged);
      if (!merged.some(t => t.id === selectedId) && merged[0]) {
        setSelectedId(merged[0].id);
      }
    } catch {
      // Keep default tailors offline
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const applyPreset = (sz: string) => {
    setSizePreset(sz);
    const p = SIZE_PRESETS[sz];
    if (p) {
      setChest(String(p.chest));
      setWaist(String(p.waist));
      setShoulder(String(p.shoulder));
      setLength(String(p.length));
    }
  };

  const selectedTailor = tailors.find(t => t.id === selectedId) || tailors[0];
  const pricing = useMemo(
    () =>
      calculateGarmentDesignPrice({
        garment: activeDesign.garment || 'Polo Shirt',
        fabric: activeDesign.fabric || 'Pique Knit',
        colors: activeDesign.colors as Record<string, string | undefined>,
        fit,
        tailorFee: selectedTailor?.fee,
      }),
    [activeDesign, fit, selectedTailor]
  );

  const visibleTailors = tailors.filter(t => catFilter === 'ALL' || t.category === catFilter);

  const handleDispatch = async () => {
    setErrMsg('');
    setStatusMsg('');
    if (!selectedTailor) return;
    setBusy(true);
    try {
      const created = await createUserOrder({
        design: {
          title: activeDesign.title || 'Custom 3D Garment',
          garment: activeDesign.garment || 'Polo Shirt',
          fabric: activeDesign.fabric || 'Pique Knit',
          colors: activeDesign.colors || { body: '#D6CFC2', sleeves: '#D6CFC2', collar: '#C4B9A5' },
          thumb: activeDesign.thumb || '',
        },
        tailor: selectedTailor,
        pricing,
        fit,
        contact: contact.trim() || user.email,
        notes: notes.trim(),
        measurements: {
          chest: Number(chest) || 98,
          waist: Number(waist) || 84,
          shoulder: Number(shoulder) || 45,
          length: Number(length) || 71,
        },
      });
      await onOrderCreated();
      setStatusMsg(
        `Dispatched #${created.orderId} to ${selectedTailor.name} (${selectedTailor.shop}) · Total ${pricing.formattedTotal}!`
      );
    } catch (e: any) {
      setErrMsg(e?.message || 'Could not dispatch order to PHP + SQL backend.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPersonalTailor = async () => {
    if (!newName.trim()) return;
    try {
      const added = await createCustomTailor({
        name: newName.trim(),
        shop: newShop.trim() || `${newName.trim()} Tailors`,
        city: newCity.trim() || 'India',
        fee: newFee.trim() || '₹999',
        category: 'Shirts',
        specialties: ['Custom Fit', 'Personal Tailor'],
      });
      setAddModalOpen(false);
      setNewName('');
      setNewShop('');
      setNewCity('');
      await loadDirectory();
      if (added?.id) setSelectedId(added.id);
    } catch (e: any) {
      setErrMsg(e?.message || 'Could not add personal tailor.');
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Selected Design + INR Price Breakdown */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Garment &amp; INR Estimate</Text>
          <Text style={styles.totalVal}>{pricing.formattedTotal}</Text>
        </View>
        <Text style={styles.meta}>
          {activeDesign.title || 'Bespoke Polo'} · {activeDesign.garment || 'Polo Shirt'} · {activeDesign.fabric || 'Pique Knit'}
        </Text>
        <View style={styles.priceRows}>
          <Text style={styles.priceLine}>Design &amp; Fabric: {pricing.formattedDesignPrice}</Text>
          <Text style={styles.priceLine}>Tailor Stitching ({selectedTailor?.name}): {pricing.formattedTailorFee}</Text>
        </View>
      </View>

      {/* Measurements & Fit */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Measurements (cm) &amp; Fit</Text>
        <View style={styles.row}>
          {Object.keys(SIZE_PRESETS).map(sz => (
            <TouchableOpacity
              key={sz}
              style={[styles.pill, sizePreset === sz && styles.pillActive]}
              onPress={() => applyPreset(sz)}
            >
              <Text style={[styles.pillTxt, sizePreset === sz && styles.pillTxtActive]}>{sz}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.measGrid}>
          {[
            ['Chest', chest, setChest],
            ['Waist', waist, setWaist],
            ['Shoulder', shoulder, setShoulder],
            ['Length', length, setLength],
          ].map(([lbl, val, setter]: any) => (
            <View key={lbl} style={styles.measField}>
              <Text style={styles.lbl}>{lbl} (cm)</Text>
              <TextInput value={val} onChangeText={setter} keyboardType="numeric" style={styles.input} />
            </View>
          ))}
        </View>

        <Text style={styles.lbl}>Fit Cut</Text>
        <View style={styles.row}>
          {FIT_OPTIONS.map(f => (
            <TouchableOpacity key={f} style={[styles.pill, fit === f && styles.pillActive]} onPress={() => setFit(f)}>
              <Text style={[styles.pillTxt, fit === f && styles.pillTxtActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.lbl}>Contact (Phone / Email)</Text>
        <TextInput value={contact} onChangeText={setContact} style={styles.input} placeholder="+91 / email" placeholderTextColor={COLORS.textDim} />
        <Text style={styles.lbl}>Tailor Notes (Optional)</Text>
        <TextInput value={notes} onChangeText={setNotes} style={styles.input} placeholder="Collar stiffness, monogram, hem..." placeholderTextColor={COLORS.textDim} />
      </View>

      {/* Tailors Directory (Default + Registered Workshops synced from SQL) */}
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>Select Tailor ({visibleTailors.length})</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setAddModalOpen(true)}>
          <Text style={styles.addBtnTxt}>+ Add Personal Tailor</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {CATEGORIES.map(c => (
          <TouchableOpacity key={c} style={[styles.pill, catFilter === c && styles.pillActive]} onPress={() => setCatFilter(c)}>
            <Text style={[styles.pillTxt, catFilter === c && styles.pillTxtActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={{ gap: 10 }}>
        {visibleTailors.map(t => {
          const active = t.id === selectedId;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tailorCard, active && styles.tailorCardActive]}
              onPress={() => setSelectedId(t.id)}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.tailorName}>{t.name}</Text>
                <Text style={styles.tailorFee}>{t.fee}</Text>
              </View>
              <Text style={styles.tailorShop}>
                {t.shop} · {t.city} · ★ {t.rating} ({t.eta})
              </Text>
              <Text style={styles.tailorBio}>{t.bio}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {statusMsg ? <Text style={styles.okMsg}>{statusMsg}</Text> : null}
      {errMsg ? <Text style={styles.errMsg}>{errMsg}</Text> : null}

      <TouchableOpacity style={styles.dispatchBtn} onPress={handleDispatch} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#090b0f" />
        ) : (
          <Text style={styles.dispatchTxt}>
            Send Design &amp; Measurements ({pricing.formattedTotal}) →
          </Text>
        )}
      </TouchableOpacity>

      <Modal visible={addModalOpen} transparent animationType="fade" onRequestClose={() => setAddModalOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Add Personal Tailor</Text>
            <TextInput value={newName} onChangeText={setNewName} placeholder="Tailor Name" placeholderTextColor={COLORS.textDim} style={styles.input} />
            <TextInput value={newShop} onChangeText={setNewShop} placeholder="Shop / Boutique Name" placeholderTextColor={COLORS.textDim} style={styles.input} />
            <TextInput value={newCity} onChangeText={setNewCity} placeholder="City" placeholderTextColor={COLORS.textDim} style={styles.input} />
            <TextInput value={newFee} onChangeText={setNewFee} placeholder="Fee (e.g. ₹999)" placeholderTextColor={COLORS.textDim} style={styles.input} />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity style={styles.pill} onPress={() => setAddModalOpen(false)}>
                <Text style={styles.pillTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.pill, styles.pillActive]} onPress={handleAddPersonalTailor}>
                <Text style={styles.pillTxtActive}>Save Tailor</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, gap: 12, paddingBottom: 34 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 12, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: '#fff', fontSize: 14.5, fontWeight: '800' },
  totalVal: { color: COLORS.success, fontSize: 18, fontWeight: '800' },
  meta: { color: COLORS.textMuted, fontSize: 12 },
  priceRows: { backgroundColor: COLORS.bg, borderRadius: 8, padding: 8, gap: 3 },
  priceLine: { color: COLORS.textMuted, fontSize: 11.5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 6, paddingHorizontal: 11, paddingVertical: 6 },
  pillActive: { backgroundColor: 'rgba(56,189,248,0.18)', borderColor: COLORS.primary },
  pillTxt: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  pillTxtActive: { color: '#fff', fontWeight: '800' },
  measGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  measField: { width: '48.5%', gap: 4 },
  lbl: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  input: { backgroundColor: COLORS.bg, color: '#fff', borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 },
  addBtn: { borderWidth: 1, borderColor: COLORS.primary, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  addBtnTxt: { color: COLORS.primary, fontSize: 11.5, fontWeight: '700' },
  tailorCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, gap: 4 },
  tailorCardActive: { borderColor: COLORS.primary, backgroundColor: 'rgba(56,189,248,0.1)' },
  tailorName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  tailorFee: { color: COLORS.success, fontSize: 13.5, fontWeight: '800' },
  tailorShop: { color: COLORS.primary, fontSize: 11.5, fontWeight: '600' },
  tailorBio: { color: COLORS.textMuted, fontSize: 11.5, lineHeight: 16 },
  okMsg: { color: COLORS.success, backgroundColor: 'rgba(52,211,153,0.12)', borderRadius: 8, padding: 10, fontSize: 12.5, fontWeight: '600' },
  errMsg: { color: COLORS.danger, backgroundColor: 'rgba(251,113,133,0.12)', borderRadius: 8, padding: 10, fontSize: 12 },
  dispatchBtn: { backgroundColor: '#fff', borderRadius: RADIUS.sm, paddingVertical: 14, alignItems: 'center', marginTop: 2 },
  dispatchTxt: { color: '#090b0f', fontWeight: '800', fontSize: 13.5 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.lg, padding: 16, gap: 10 },
});
