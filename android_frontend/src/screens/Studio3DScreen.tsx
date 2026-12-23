import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { getStudioWebUrl } from '../config';
import { COLOR_PALETTE, FABRICS, GARMENTS, calculateGarmentDesignPrice } from '../services/pricing';
import { COLORS, RADIUS } from '../theme';
import { DesignColors, SavedDesign } from '../types/models';

const StudioWebView = WebView as unknown as React.ComponentType<any>;

interface Props {
  activeDesign: Partial<SavedDesign>;
  onChangeDesign: (next: Partial<SavedDesign>) => void;
  onSaveDesignToCloud: (design: Partial<SavedDesign>) => Promise<void>;
  onSendSnapshotToVton: (vtonPngDataUrl: string, category: string, title: string) => Promise<void>;
  onDispatchToTailor: (design: Partial<SavedDesign>) => void;
}

export function Studio3DScreen({
  activeDesign,
  onChangeDesign,
  onSaveDesignToCloud,
  onSendSnapshotToVton,
  onDispatchToTailor,
}: Props) {
  const webRef = useRef<any>(null);
  const [webReady, setWebReady] = useState(false);
  const [webError, setWebError] = useState(false);
  const [activeZone, setActiveZone] = useState<keyof DesignColors>('body');
  const [busyAction, setBusyAction] = useState<'save' | 'vton' | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  const garment = activeDesign.garment || 'Polo Shirt';
  const fabric = activeDesign.fabric || 'Pique Knit';
  const title = activeDesign.title || 'Bespoke Oatmeal Polo';
  const colors: DesignColors = activeDesign.colors || {
    body: '#CBBBA0',
    sleeves: '#CBBBA0',
    collar: '#CBBBA0',
  };

  const pricing = useMemo(
    () => calculateGarmentDesignPrice({ garment, fabric, colors }),
    [garment, fabric, colors]
  );

  const injectBridge = (jsCall: string) => {
    webRef.current?.injectJavaScript(`window.__ATELIER_RN_BRIDGE__ && window.__ATELIER_RN_BRIDGE__.${jsCall}; true;`);
  };

  const injectFabric = (fabName: string) => {
    webRef.current?.injectJavaScript(
      `(function(){var f=${JSON.stringify(fabName)};var btn=document.querySelector('.fabric-row[data-f="'+f+'"]')||document.querySelector('.fabric-circle[data-f="'+f+'"]');if(btn){btn.click();}else if(window.__ATELIER_RN_BRIDGE__){window.__ATELIER_RN_BRIDGE__.setFabric(f);}})();true;`
    );
  };

  const handleSelectGarment = (g: string) => {
    onChangeDesign({ ...activeDesign, garment: g, title: `${fabric} ${g}` });
    injectBridge(`setGarment(${JSON.stringify(g)})`);
    injectBridge(`setTitle(${JSON.stringify(`${fabric} ${g}`)})`);
  };

  const handleSelectFabric = (f: string) => {
    onChangeDesign({ ...activeDesign, fabric: f });
    injectFabric(f);
  };

  const handleSelectColor = (hex: string) => {
    const nextColors = { ...colors, [activeZone]: hex };
    onChangeDesign({ ...activeDesign, colors: nextColors });
    injectBridge(`setZoneColor(${JSON.stringify(activeZone)}, ${JSON.stringify(hex)})`);
  };

  const handleBridgeMessage = async (event: { nativeEvent: { data: string } }) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        setWebReady(true);
        setWebError(false);
        injectBridge(`setGarment(${JSON.stringify(garment)})`);
        injectFabric(fabric);
        injectBridge(`setZoneColor("body", ${JSON.stringify(colors.body)})`);
        injectBridge(`setZoneColor("sleeves", ${JSON.stringify(colors.sleeves)})`);
        injectBridge(`setZoneColor("collar", ${JSON.stringify(colors.collar)})`);
      } else if (msg.type === 'snapshot') {
        const merged: Partial<SavedDesign> = {
          ...activeDesign,
          title,
          garment,
          fabric,
          colors,
          thumb: msg.thumb || activeDesign.thumb,
        };
        if (busyAction === 'vton' && msg.vtonPng) {
          const cat = ['Jeans', 'Trousers', 'Skirt'].includes(garment)
            ? 'bottoms'
            : garment === 'Dress'
              ? 'one-pieces'
              : 'tops';
          await onSendSnapshotToVton(msg.vtonPng, cat, title);
        } else if (busyAction === 'save') {
          await onSaveDesignToCloud(merged);
          setStatusMsg(`Saved "${title}" to PHP + SQL Cloud!`);
        }
        setBusyAction(null);
      }
    } catch {
      setBusyAction(null);
    }
  };

  const triggerAction = async (kind: 'save' | 'vton') => {
    setStatusMsg('');
    setBusyAction(kind);
    if (webReady && !webError) {
      injectBridge('captureSnapshot()');
      return;
    }
    try {
      if (kind === 'save') {
        await onSaveDesignToCloud({ ...activeDesign, title, garment, fabric, colors });
        setStatusMsg(`Saved "${title}" to PHP + SQL!`);
      } else {
        setStatusMsg('3D WebGL viewport offline — pick a garment in Try-On Studio directly.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <View style={styles.root}>
      {/* Interactive 3D Three.js WebGL Viewport */}
      <View style={styles.viewportWrap}>
        {!webError ? (
          <StudioWebView
            ref={webRef}
            source={{ uri: getStudioWebUrl() }}
            style={styles.webview}
            onMessage={handleBridgeMessage}
            onError={() => setWebError(true)}
            onHttpError={() => setWebError(true)}
            javaScriptEnabled
            domStorageEnabled
            originWhitelist={['*']}
          />
        ) : (
          <View style={styles.offlineBox}>
            <Text style={styles.offlineTitle}>3D WebGL Studio Offline</Text>
            <Text style={styles.offlineSub}>
              Start `web_frontend` (`vite --port 8000 --host 0.0.0.0`) on your server host for live 3D rendering, or continue configuring specifications and INR pricing below.
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setWebError(false);
                setWebReady(false);
              }}
            >
              <Text style={styles.retryTxt}>Retry 3D Viewport</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.priceBadge}>
          <Text style={styles.priceLbl}>DESIGN ESTIMATE</Text>
          <Text style={styles.priceVal}>{pricing.formattedDesignPrice}</Text>
        </View>

        <View style={styles.camBar}>
          {(['hero', 'front', 'back'] as const).map(v => (
            <TouchableOpacity key={v} style={styles.camBtn} onPress={() => injectBridge(`setCamera("${v}")`)}>
              <Text style={styles.camTxt}>{v.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Native Android Parameter Controls */}
      <ScrollView style={styles.controls} contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 28 }}>
        <View style={styles.rowBetween}>
          <TextInput
            value={title}
            onChangeText={t => {
              onChangeDesign({ ...activeDesign, title: t });
              injectBridge(`setTitle(${JSON.stringify(t)})`);
            }}
            style={styles.titleInput}
            placeholder="Design Title"
            placeholderTextColor={COLORS.textDim}
          />
          <Text style={styles.metaChip}>{garment}</Text>
        </View>

        {statusMsg ? <Text style={styles.okMsg}>{statusMsg}</Text> : null}

        <Text style={styles.secLbl}>GARMENT SILHOUETTE</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {GARMENTS.map(g => (
            <TouchableOpacity
              key={g}
              style={[styles.pill, garment === g && styles.pillActive]}
              onPress={() => handleSelectGarment(g)}
            >
              <Text style={[styles.pillTxt, garment === g && styles.pillTxtActive]}>{g}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.secLbl}>PBR FABRIC MATERIAL</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {FABRICS.map(f => (
            <TouchableOpacity
              key={f}
              style={[styles.pill, fabric === f && styles.pillActive]}
              onPress={() => handleSelectFabric(f)}
            >
              <Text style={[styles.pillTxt, fabric === f && styles.pillTxtActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.rowBetween}>
          <Text style={styles.secLbl}>COLOR ZONE</Text>
          <View style={styles.zoneTabs}>
            {(['body', 'sleeves', 'collar'] as const).map(z => (
              <TouchableOpacity
                key={z}
                style={[styles.zoneBtn, activeZone === z && styles.zoneBtnActive]}
                onPress={() => setActiveZone(z)}
              >
                <Text style={[styles.zoneTxt, activeZone === z && styles.zoneTxtActive]}>{z.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {COLOR_PALETTE.map(c => {
            const selected = (colors[activeZone] || '').toUpperCase() === c.hex.toUpperCase();
            return (
              <TouchableOpacity
                key={c.hex}
                style={[styles.swatchWrap, selected && styles.swatchWrapActive]}
                onPress={() => handleSelectColor(c.hex)}
              >
                <View style={[styles.swatchDot, { backgroundColor: c.hex }]} />
                <Text style={styles.swatchName}>{c.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.btnSec} onPress={() => triggerAction('save')} disabled={busyAction !== null}>
            {busyAction === 'save' ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.btnSecTxt}>Save to SQL</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnAccent} onPress={() => triggerAction('vton')} disabled={busyAction !== null}>
            {busyAction === 'vton' ? <ActivityIndicator color="#090b0f" size="small" /> : <Text style={styles.btnAccentTxt}>Try-On (VTON)</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => onDispatchToTailor({ ...activeDesign, title, garment, fabric, colors })}
          >
            <Text style={styles.btnPrimaryTxt}>Tailor ({pricing.formattedDesignPrice})</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  viewportWrap: { height: 295, backgroundColor: '#0e1118', borderBottomWidth: 1, borderColor: COLORS.borderStrong },
  webview: { flex: 1, backgroundColor: '#0e1118' },
  offlineBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 8 },
  offlineTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  offlineSub: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 17 },
  retryBtn: { backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, marginTop: 4 },
  retryTxt: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  priceBadge: {
    position: 'absolute', top: 10, left: 10,
    backgroundColor: 'rgba(9,11,15,0.85)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.45)',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  priceLbl: { color: COLORS.textMuted, fontSize: 9, fontWeight: '700' },
  priceVal: { color: COLORS.success, fontSize: 14, fontWeight: '800' },
  camBar: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', gap: 6 },
  camBtn: { backgroundColor: 'rgba(9,11,15,0.82)', borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  camTxt: { color: '#fff', fontSize: 10, fontWeight: '700' },
  controls: { flex: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  titleInput: { flex: 1, backgroundColor: COLORS.surface, color: '#fff', borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.sm, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13.5, fontWeight: '700' },
  metaChip: { color: COLORS.primary, fontSize: 11.5, fontWeight: '700', backgroundColor: 'rgba(56,189,248,0.12)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 },
  okMsg: { color: COLORS.success, backgroundColor: 'rgba(52,211,153,0.12)', padding: 8, borderRadius: 6, fontSize: 12 },
  secLbl: { color: COLORS.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  hList: { gap: 7, paddingVertical: 2 },
  pill: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillActive: { backgroundColor: 'rgba(56,189,248,0.18)', borderColor: COLORS.primary },
  pillTxt: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  pillTxtActive: { color: '#fff' },
  zoneTabs: { flexDirection: 'row', gap: 6 },
  zoneBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: COLORS.border },
  zoneBtnActive: { backgroundColor: COLORS.surfaceAlt, borderColor: COLORS.primary },
  zoneTxt: { color: COLORS.textDim, fontSize: 10.5, fontWeight: '700' },
  zoneTxtActive: { color: COLORS.primary },
  swatchWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  swatchWrapActive: { borderColor: COLORS.primary, backgroundColor: COLORS.surfaceAlt },
  swatchDot: { width: 16, height: 16, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  swatchName: { color: COLORS.text, fontSize: 11.5 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btnSec: { flex: 1, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.borderStrong, borderRadius: RADIUS.sm, paddingVertical: 11, alignItems: 'center' },
  btnSecTxt: { color: '#fff', fontWeight: '700', fontSize: 12 },
  btnAccent: { flex: 1, backgroundColor: COLORS.primary, borderRadius: RADIUS.sm, paddingVertical: 11, alignItems: 'center' },
  btnAccentTxt: { color: '#090b0f', fontWeight: '800', fontSize: 12 },
  btnPrimary: { flex: 1.2, backgroundColor: '#fff', borderRadius: RADIUS.sm, paddingVertical: 11, alignItems: 'center' },
  btnPrimaryTxt: { color: '#090b0f', fontWeight: '800', fontSize: 12 },
});
