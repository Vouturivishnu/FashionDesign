import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  fetchTailorOrders,
  signInTailor,
  signOutTailor,
  signUpTailor,
  updateTailorOrderStage,
  updateTailorProfile,
} from '../services/api';
import { ORDER_STAGES, calculateGarmentDesignPrice } from '../services/pricing';
import { COLORS, RADIUS } from '../theme';
import { OrderItem, TailorAccount } from '../types/models';

interface Props {
  tailorSession: TailorAccount | null;
  onTailorSessionChange: (t: TailorAccount | null) => void;
  onBackToUserApp: () => void;
  onOpenServerConfig: () => void;
}

export function TailorPortalScreen({
  tailorSession,
  onTailorSessionChange,
  onBackToUserApp,
  onOpenServerConfig,
}: Props) {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [shop, setShop] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Shirts');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authErr, setAuthErr] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [scope, setScope] = useState<'assigned' | 'all'>('all');
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [noteByOrder, setNoteByOrder] = useState<Record<string, string>>({});
  const [feeInput, setFeeInput] = useState(tailorSession?.fee || '₹999');
  const [profileMsg, setProfileMsg] = useState('');

  const loadOrders = async (t: TailorAccount | null = tailorSession) => {
    if (!t) return;
    setRefreshing(true);
    try {
      const list = await fetchTailorOrders(scope, t);
      setOrders(list);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (tailorSession) {
      setFeeInput(tailorSession.fee || '₹999');
      loadOrders(tailorSession);
    }
  }, [tailorSession, scope]);

  const handleTailorAuth = async () => {
    setAuthErr('');
    if (!email.trim() || password.length < 6) {
      setAuthErr('Workshop email and password (min 6 chars) are required.');
      return;
    }
    if (authMode === 'signup' && !name.trim()) {
      setAuthErr('Tailor Name is required.');
      return;
    }
    setAuthLoading(true);
    try {
      const acc =
        authMode === 'signup'
          ? await signUpTailor({ name, shop, city, phone, category, email, password })
          : await signInTailor({ email, password });
      onTailorSessionChange(acc);
    } catch (e: any) {
      setAuthErr(e?.message || 'Tailor authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdvanceStage = async (order: OrderItem, nextStatus: string) => {
    if (!tailorSession) return;
    const note = (noteByOrder[order.orderId] || '').trim();
    try {
      const updated = await updateTailorOrderStage(order.orderId, {
        status: nextStatus,
        tailorNote: note || order.tailorNote || `Stage updated to ${nextStatus}`,
        updatedBy: tailorSession.name,
      });
      setOrders(prev => prev.map(o => (o.orderId === order.orderId ? updated : o)));
    } catch (e: any) {
      setProfileMsg(e?.message || 'Stage update failed');
    }
  };

  const handleSaveFee = async () => {
    if (!tailorSession) return;
    try {
      const updated = await updateTailorProfile({ fee: feeInput.trim() || '₹999' });
      onTailorSessionChange(updated);
      setProfileMsg('Workshop fee updated in SQL directory!');
    } catch (e: any) {
      setProfileMsg(e?.message || 'Could not update profile');
    }
  };

  if (!tailorSession) {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
        <View style={styles.rowBetween}>
          <TouchableOpacity style={styles.hdrBtn} onPress={onBackToUserApp}>
            <Text style={styles.hdrBtnTxt}>← User / Designer App</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.hdrBtn} onPress={onOpenServerConfig}>
            <Text style={styles.hdrBtnTxt}>Server</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.brand}>3D FASHION // TAILOR WORKSHOP PORTAL</Text>
        <Text style={styles.sub}>
          New tailors registered here automatically appear in the Customer Select Tailor directory so users can send 3D orders directly to your workshop.
        </Text>

        <View style={styles.card}>
          <View style={styles.tabs}>
            <TouchableOpacity style={[styles.tab, authMode === 'login' && styles.tabActive]} onPress={() => setAuthMode('login')}>
              <Text style={[styles.tabTxt, authMode === 'login' && styles.tabTxtActive]}>Workshop Login</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tab, authMode === 'signup' && styles.tabActive]} onPress={() => setAuthMode('signup')}>
              <Text style={[styles.tabTxt, authMode === 'signup' && styles.tabTxtActive]}>Register Workshop</Text>
            </TouchableOpacity>
          </View>

          {authMode === 'signup' && (
            <>
              <TextInput value={name} onChangeText={setName} placeholder="Master Tailor Name" placeholderTextColor={COLORS.textDim} style={styles.input} />
              <TextInput value={shop} onChangeText={setShop} placeholder="Atelier / Shop Name" placeholderTextColor={COLORS.textDim} style={styles.input} />
              <TextInput value={city} onChangeText={setCity} placeholder="City (e.g. Mumbai)" placeholderTextColor={COLORS.textDim} style={styles.input} />
              <TextInput value={phone} onChangeText={setPhone} placeholder="Phone (+91 ...)" placeholderTextColor={COLORS.textDim} style={styles.input} keyboardType="phone-pad" />
              <View style={styles.row}>
                {['Shirts', 'Couture', 'Outerwear', 'Denim'].map(cat => (
                  <TouchableOpacity key={cat} style={[styles.pill, category === cat && styles.pillActive]} onPress={() => setCategory(cat)}>
                    <Text style={[styles.pillTxt, category === cat && styles.pillTxtActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <TextInput value={email} onChangeText={setEmail} placeholder="tailor@atelier.com" placeholderTextColor={COLORS.textDim} style={styles.input} autoCapitalize="none" keyboardType="email-address" />
          <TextInput value={password} onChangeText={setPassword} placeholder="Password (min 6 chars)" placeholderTextColor={COLORS.textDim} style={styles.input} secureTextEntry />

          {authErr ? <Text style={styles.err}>{authErr}</Text> : null}

          <TouchableOpacity style={styles.submitBtn} onPress={handleTailorAuth} disabled={authLoading}>
            {authLoading ? (
              <ActivityIndicator color="#090b0f" />
            ) : (
              <Text style={styles.submitTxt}>
                {authMode === 'signup' ? 'Register Tailor Workshop →' : 'Sign In to Workshop →'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadOrders()} tintColor={COLORS.primary} />}
    >
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.brand}>{tailorSession.shop}</Text>
          <Text style={styles.workshopOwner}>{tailorSession.name} · {tailorSession.city}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity style={styles.hdrBtn} onPress={onBackToUserApp}>
            <Text style={styles.hdrBtnTxt}>User App</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.hdrBtn}
            onPress={async () => {
              await signOutTailor();
              onTailorSessionChange(null);
            }}
          >
            <Text style={styles.hdrBtnTxt}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Workshop Fee Control */}
      <View style={styles.card}>
        <Text style={styles.secLbl}>WORKSHOP STITCHING FEE (INR)</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={feeInput} onChangeText={setFeeInput} style={[styles.input, { flex: 1 }]} />
          <TouchableOpacity style={styles.saveFeeBtn} onPress={handleSaveFee}>
            <Text style={styles.saveFeeTxt}>Save Fee</Text>
          </TouchableOpacity>
        </View>
        {profileMsg ? <Text style={styles.okMsg}>{profileMsg}</Text> : null}
      </View>

      {/* Scope Filter */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TouchableOpacity style={[styles.pill, scope === 'all' && styles.pillActive]} onPress={() => setScope('all')}>
          <Text style={[styles.pillTxt, scope === 'all' && styles.pillTxtActive]}>All Incoming ({orders.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.pill, scope === 'assigned' && styles.pillActive]} onPress={() => setScope('assigned')}>
          <Text style={[styles.pillTxt, scope === 'assigned' && styles.pillTxtActive]}>Assigned to Me</Text>
        </TouchableOpacity>
      </View>

      {orders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.sub}>No customer orders in queue yet. Pull to refresh.</Text>
        </View>
      ) : (
        orders.map(o => {
          const idx = ORDER_STAGES.indexOf(o.status);
          const nextStage = idx >= 0 && idx < ORDER_STAGES.length - 1 ? ORDER_STAGES[idx + 1] : null;
          const total =
            o.pricing?.formattedTotal ||
            calculateGarmentDesignPrice({
              garment: o.design?.garment,
              fabric: o.design?.fabric,
              colors: o.design?.colors,
              fit: o.fit,
              tailorFee: o.tailor?.fee,
            }).formattedTotal;

          return (
            <View key={o.orderId} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.orderTitle}>#{o.orderId} · {o.design?.title || o.design?.garment}</Text>
                <Text style={styles.feeTxt}>{total}</Text>
              </View>
              <Text style={styles.meta}>
                {o.design?.garment} · {o.design?.fabric} · Fit: {o.fit}
              </Text>
              <Text style={styles.meta}>
                Measurements: Chest {o.measurements?.chest ?? 98}cm · Waist {o.measurements?.waist ?? 84}cm · Shoulder {o.measurements?.shoulder ?? 45}cm
              </Text>
              <Text style={styles.stageTag}>Current Stage: {o.status}</Text>

              <TextInput
                value={noteByOrder[o.orderId] ?? ''}
                onChangeText={t => setNoteByOrder(prev => ({ ...prev, [o.orderId]: t }))}
                placeholder="Acknowledgement / designing note for customer..."
                placeholderTextColor={COLORS.textDim}
                style={styles.input}
              />

              <View style={styles.row}>
                {o.status === 'Sent to Tailor' && (
                  <TouchableOpacity
                    style={styles.ackBtn}
                    onPress={() => handleAdvanceStage(o, 'Accepted / Designing Acknowledged')}
                  >
                    <Text style={styles.ackBtnTxt}>Acknowledge Design ✓</Text>
                  </TouchableOpacity>
                )}
                {nextStage && (
                  <TouchableOpacity style={styles.nextBtn} onPress={() => handleAdvanceStage(o, nextStage)}>
                    <Text style={styles.nextBtnTxt}>Move to: {nextStage} →</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  authContent: { padding: 18, paddingTop: 42, gap: 14, paddingBottom: 40 },
  content: { padding: 14, paddingTop: 38, gap: 12, paddingBottom: 36 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: COLORS.primary, fontSize: 12, fontWeight: '800', letterSpacing: 0.7 },
  workshopOwner: { color: '#fff', fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12.5, lineHeight: 18 },
  hdrBtn: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  hdrBtnTxt: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 14, gap: 10 },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.bg, borderRadius: RADIUS.sm, padding: 4, gap: 4 },
  tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 6 },
  tabActive: { backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.borderStrong },
  tabTxt: { color: COLORS.textMuted, fontWeight: '700', fontSize: 12.5 },
  tabTxtActive: { color: '#fff' },
  input: { backgroundColor: COLORS.bg, color: '#fff', borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 9, fontSize: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  pillActive: { backgroundColor: 'rgba(56,189,248,0.18)', borderColor: COLORS.primary },
  pillTxt: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '700' },
  pillTxtActive: { color: '#fff' },
  err: { color: COLORS.danger, fontSize: 12 },
  submitBtn: { backgroundColor: '#fff', borderRadius: 8, paddingVertical: 13, alignItems: 'center' },
  submitTxt: { color: '#090b0f', fontWeight: '800', fontSize: 13.5 },
  secLbl: { color: COLORS.textMuted, fontSize: 10.5, fontWeight: '800' },
  saveFeeBtn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 14, justifyContent: 'center' },
  saveFeeTxt: { color: '#090b0f', fontWeight: '800', fontSize: 12 },
  okMsg: { color: COLORS.success, fontSize: 12 },
  emptyCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 20, alignItems: 'center' },
  orderTitle: { color: '#fff', fontSize: 14, fontWeight: '800', flex: 1 },
  feeTxt: { color: COLORS.success, fontSize: 14, fontWeight: '800' },
  meta: { color: COLORS.textMuted, fontSize: 11.5 },
  stageTag: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  ackBtn: { backgroundColor: COLORS.success, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  ackBtnTxt: { color: '#052e16', fontWeight: '800', fontSize: 12 },
  nextBtn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  nextBtnTxt: { color: '#090b0f', fontWeight: '800', fontSize: 12 },
});
