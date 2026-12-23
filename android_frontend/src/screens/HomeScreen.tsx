import React from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { resolveMediaUrl } from '../config';
import { ORDER_STAGES, calculateGarmentDesignPrice } from '../services/pricing';
import { COLORS, RADIUS } from '../theme';
import { ActiveTab, OrderItem, SavedDesign, UserSession } from '../types/models';

const STARTERS: {
  title: string;
  garment: string;
  fabric: string;
  colors: { body: string; sleeves: string; collar: string };
}[] = [
  { title: 'Oatmeal Knit Polo', garment: 'Polo Shirt', fabric: 'Pique Knit', colors: { body: '#D6CFC2', sleeves: '#D6CFC2', collar: '#C4B9A5' } },
  { title: 'Tailored Oxford Shirt', garment: 'Shirt', fabric: 'Oxford', colors: { body: '#4B6B94', sleeves: '#4B6B94', collar: '#F4F1EA' } },
  { title: 'Charcoal Boxy Hoodie', garment: 'Hoodie', fabric: 'Jersey', colors: { body: '#2B3038', sleeves: '#2B3038', collar: '#1E2228' } },
  { title: 'Leather Bomber Jacket', garment: 'Jacket', fabric: 'Leather', colors: { body: '#1E2024', sleeves: '#1E2024', collar: '#14161A' } },
  { title: 'Emerald Silk Dress', garment: 'Dress', fabric: 'Silk', colors: { body: '#1F5143', sleeves: '#1F5143', collar: '#1F5143' } },
  { title: 'Indigo Selvedge Jeans', garment: 'Jeans', fabric: 'Denim', colors: { body: '#1E3A5F', sleeves: '#1E3A5F', collar: '#1E3A5F' } },
];

interface Props {
  user: UserSession;
  designs: SavedDesign[];
  orders: OrderItem[];
  refreshing: boolean;
  onRefresh: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onOpenDesign: (d: Partial<SavedDesign>) => void;
  onDeleteDesign: (id: string) => void;
  onSendDesignToTailor: (d: Partial<SavedDesign>) => void;
  onSignOut: () => void;
  onOpenServerConfig: () => void;
}

export function HomeScreen({
  user,
  designs,
  orders,
  refreshing,
  onRefresh,
  onNavigate,
  onOpenDesign,
  onDeleteDesign,
  onSendDesignToTailor,
  onSignOut,
  onOpenServerConfig,
}: Props) {
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>3D FASHION</Text>
          <Text style={styles.welcome}>Welcome, {user.name}</Text>
        </View>
        <View style={styles.hdrActions}>
          <TouchableOpacity style={styles.hdrBtn} onPress={onOpenServerConfig}>
            <Text style={styles.hdrBtnTxt}>Server</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.hdrBtn} onPress={onSignOut}>
            <Text style={styles.hdrBtnTxt}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Metrics */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statVal}>{designs.length}</Text>
          <Text style={styles.statLbl}>SQL Designs</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, { color: COLORS.primary }]}>{orders.length}</Text>
          <Text style={styles.statLbl}>Tailor Orders</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, { color: COLORS.success }]}>12</Text>
          <Text style={styles.statLbl}>PBR Fabrics</Text>
        </View>
      </View>

      {/* Quick Workflow Steps */}
      <Text style={styles.secTitle}>Bespoke 4-Step Pipeline</Text>
      <View style={styles.grid2}>
        <TouchableOpacity style={styles.stepCard} onPress={() => onNavigate('advisor')}>
          <Text style={styles.stepNum}>STEP 1 · COLOURS</Text>
          <Text style={styles.stepTitle}>L*a*b* Colour Advisor</Text>
          <Text style={styles.stepSub}>Camera skin-tone &amp; undertone palette</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stepCard} onPress={() => onNavigate('studio')}>
          <Text style={styles.stepNum}>STEP 2 · 3D CAD</Text>
          <Text style={styles.stepTitle}>3D Clothing Studio</Text>
          <Text style={styles.stepSub}>Sculpt garments, fabrics &amp; zone colors</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stepCard} onPress={() => onNavigate('tryon')}>
          <Text style={styles.stepNum}>STEP 3 · FASHN VTON</Text>
          <Text style={styles.stepTitle}>Virtual Try-On</Text>
          <Text style={styles.stepSub}>FASHN v1.5 AI neural fit preview</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stepCard} onPress={() => onNavigate('tailor')}>
          <Text style={styles.stepNum}>STEP 4 · TAILOR</Text>
          <Text style={styles.stepTitle}>Dispatch to Tailor</Text>
          <Text style={styles.stepSub}>Send measurements &amp; INR order</Text>
        </TouchableOpacity>
      </View>

      {/* Starter Templates */}
      <Text style={styles.secTitle}>Starter Garment Blocks (Tap to Edit in 3D)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {STARTERS.map(s => {
          const p = calculateGarmentDesignPrice({ garment: s.garment, fabric: s.fabric, colors: s.colors });
          return (
            <TouchableOpacity key={s.title} style={styles.tplCard} onPress={() => onOpenDesign(s)}>
              <View style={[styles.tplSwatch, { backgroundColor: s.colors.body }]} />
              <Text style={styles.tplTitle} numberOfLines={1}>{s.title}</Text>
              <Text style={styles.tplMeta}>{s.garment} · {s.fabric}</Text>
              <Text style={styles.tplPrice}>{p.formattedDesignPrice}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Cloud SQL Saved Designs */}
      <View style={styles.rowBetween}>
        <Text style={styles.secTitle}>Saved 3D Designs ({designs.length})</Text>
        <TouchableOpacity onPress={() => onNavigate('studio')}>
          <Text style={styles.linkTxt}>+ New Design</Text>
        </TouchableOpacity>
      </View>
      {designs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>No saved 3D designs yet. Open 3D Studio and tap Save to SQL.</Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {designs.map(d => {
            const pr = calculateGarmentDesignPrice({ garment: d.garment, fabric: d.fabric, colors: d.colors });
            return (
              <View key={d.id} style={styles.designRow}>
                {d.thumb ? (
                  <Image source={{ uri: resolveMediaUrl(d.thumb, 'php') }} style={styles.designThumb} />
                ) : (
                  <View style={[styles.designThumb, { backgroundColor: d.colors?.body || '#1f2937' }]} />
                )}
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.designTitle}>{d.title}</Text>
                  <Text style={styles.designMeta}>
                    {d.garment} · {d.fabric} · <Text style={{ color: COLORS.success }}>{pr.formattedDesignPrice}</Text>
                  </Text>
                  <View style={styles.smallActions}>
                    <TouchableOpacity style={styles.miniPrimary} onPress={() => onOpenDesign(d)}>
                      <Text style={styles.miniPrimaryTxt}>Edit 3D</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.miniBtn} onPress={() => onSendDesignToTailor(d)}>
                      <Text style={styles.miniBtnTxt}>Order Tailor</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.miniDanger} onPress={() => onDeleteDesign(d.id)}>
                      <Text style={styles.miniDangerTxt}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Tailor Order History & Designing Acknowledgements */}
      <View style={styles.rowBetween}>
        <Text style={styles.secTitle}>Order History &amp; Tailor Status</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Text style={styles.linkTxt}>Refresh</Text>
        </TouchableOpacity>
      </View>
      {orders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>No tailor orders placed yet. Dispatch a design in Step 4 to track progress here.</Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {orders.map(o => {
            const stageIdx = Math.max(0, ORDER_STAGES.indexOf(o.status));
            const totalInr =
              o.pricing?.formattedTotal ||
              calculateGarmentDesignPrice({
                garment: o.design?.garment,
                fabric: o.design?.fabric,
                colors: o.design?.colors,
                fit: o.fit,
                tailorFee: o.tailor?.fee,
              }).formattedTotal;
            return (
              <View key={o.orderId} style={styles.orderCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.orderId}>#{o.orderId} · {o.design?.title || o.design?.garment}</Text>
                  <Text style={styles.orderPrice}>{totalInr}</Text>
                </View>
                <Text style={styles.orderMeta}>
                  Tailor: {o.tailor?.name || 'Workshop'} ({o.tailor?.shop || ''})
                </Text>

                {/* Pipeline Bar */}
                <View style={styles.pipeRow}>
                  {ORDER_STAGES.map((st, idx) => (
                    <View
                      key={st}
                      style={[
                        styles.pipeSeg,
                        idx < stageIdx && styles.pipeDone,
                        idx === stageIdx && styles.pipeCurr,
                      ]}
                    />
                  ))}
                </View>
                <Text style={styles.ackBanner}>
                  {o.tailorNote
                    ? `Tailor Update: ${o.tailorNote}`
                    : `Current Stage: ${o.status}`}
                </Text>

                {Array.isArray(o.statusHistory) && o.statusHistory.length > 0 && (
                  <View style={styles.histBox}>
                    {o.statusHistory.slice(-3).reverse().map((h, i) => (
                      <Text key={i} style={styles.histLine}>
                        • <Text style={{ color: '#fff', fontWeight: '700' }}>{h.status}</Text> — {h.note || h.by}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 34 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  brand: { color: COLORS.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  welcome: { color: '#fff', fontSize: 20, fontWeight: '800' },
  hdrActions: { flexDirection: 'row', gap: 8 },
  hdrBtn: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 7 },
  hdrBtnTxt: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, alignItems: 'center' },
  statVal: { color: '#fff', fontSize: 20, fontWeight: '800' },
  statLbl: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  secTitle: { color: '#fff', fontSize: 15, fontWeight: '800', marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkTxt: { color: COLORS.primary, fontSize: 12.5, fontWeight: '700' },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stepCard: { width: '48.5%', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 12, gap: 4 },
  stepNum: { color: COLORS.primary, fontSize: 10, fontWeight: '800' },
  stepTitle: { color: '#fff', fontSize: 13.5, fontWeight: '800' },
  stepSub: { color: COLORS.textMuted, fontSize: 11, lineHeight: 15 },
  tplCard: { width: 145, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10, gap: 4 },
  tplSwatch: { height: 52, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  tplTitle: { color: '#fff', fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  tplMeta: { color: COLORS.textMuted, fontSize: 10.5 },
  tplPrice: { color: COLORS.success, fontSize: 12, fontWeight: '800' },
  emptyCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 18, alignItems: 'center' },
  emptyTxt: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  designRow: { flexDirection: 'row', gap: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10 },
  designThumb: { width: 66, height: 74, borderRadius: 8, backgroundColor: '#14171c' },
  designTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  designMeta: { color: COLORS.textMuted, fontSize: 11.5 },
  smallActions: { flexDirection: 'row', gap: 6, marginTop: 4 },
  miniPrimary: { backgroundColor: COLORS.primary, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  miniPrimaryTxt: { color: '#090b0f', fontSize: 11, fontWeight: '800' },
  miniBtn: { backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  miniBtnTxt: { color: '#fff', fontSize: 11, fontWeight: '700' },
  miniDanger: { borderWidth: 1, borderColor: 'rgba(251,113,133,0.45)', borderRadius: 6, paddingHorizontal: 9, paddingVertical: 5 },
  miniDangerTxt: { color: COLORS.danger, fontSize: 11, fontWeight: '700' },
  orderCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.md, padding: 12, gap: 6 },
  orderId: { color: '#fff', fontSize: 13.5, fontWeight: '800', flex: 1 },
  orderPrice: { color: COLORS.success, fontSize: 13.5, fontWeight: '800' },
  orderMeta: { color: COLORS.textMuted, fontSize: 11.5 },
  pipeRow: { flexDirection: 'row', gap: 4, marginVertical: 4 },
  pipeSeg: { flex: 1, height: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  pipeDone: { backgroundColor: COLORS.success },
  pipeCurr: { backgroundColor: COLORS.primary },
  ackBanner: { color: '#a7f3d0', backgroundColor: 'rgba(52,211,153,0.1)', borderRadius: 6, padding: 7, fontSize: 11.5 },
  histBox: { backgroundColor: COLORS.bg, borderRadius: 6, padding: 8, gap: 3 },
  histLine: { color: COLORS.textMuted, fontSize: 11 },
});
