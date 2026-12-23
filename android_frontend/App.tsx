import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ServerHostModal } from './src/components/ServerHostModal';
import { loadSavedServerHost } from './src/config';
import { AuthScreen } from './src/screens/AuthScreen';
import { ColorAdvisorScreen } from './src/screens/ColorAdvisorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SelectTailorScreen } from './src/screens/SelectTailorScreen';
import { Studio3DScreen } from './src/screens/Studio3DScreen';
import { TailorPortalScreen } from './src/screens/TailorPortalScreen';
import { TryOnScreen } from './src/screens/TryOnScreen';
import {
  deleteUserDesign,
  fetchUserDesigns,
  fetchUserOrders,
  getTailorSession,
  getUserSession,
  saveUserDesign,
  signOutUser,
  uploadVtonImage,
} from './src/services/api';
import { COLORS } from './src/theme';
import {
  ActiveTab,
  OrderItem,
  SavedDesign,
  TailorAccount,
  UserSession,
  VtonItem,
} from './src/types/models';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserSession | null>(null);
  const [tailorMode, setTailorMode] = useState(false);
  const [tailorSession, setTailorSession] = useState<TailorAccount | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [serverModalOpen, setServerModalOpen] = useState(false);

  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [activeDesign, setActiveDesign] = useState<Partial<SavedDesign>>({
    title: 'Bespoke Oatmeal Polo',
    garment: 'Polo Shirt',
    fabric: 'Pique Knit',
    colors: { body: '#CBBBA0', sleeves: '#CBBBA0', collar: '#CBBBA0' },
  });

  const [vtonGarment, setVtonGarment] = useState<VtonItem | null>(null);
  const [vtonPhotoType, setVtonPhotoType] = useState<'model' | 'flat-lay'>('model');
  const [vtonCategory, setVtonCategory] = useState<string>('tops');
  const [vtonPerson, setVtonPerson] = useState<VtonItem | null>(null);

  const refreshCloudWorkspace = async () => {
    setRefreshing(true);
    try {
      const [dList, oList] = await Promise.all([
        fetchUserDesigns().catch(() => []),
        fetchUserOrders().catch(() => []),
      ]);
      setDesigns(dList);
      setOrders(oList);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    (async () => {
      await loadSavedServerHost();
      const [uSess, tSess] = await Promise.all([getUserSession(), getTailorSession()]);
      setUser(uSess);
      setTailorSession(tSess);
      if (uSess) {
        await refreshCloudWorkspace();
      }
      setBooting(false);
    })();
  }, []);

  if (booting) {
    return (
      <SafeAreaProvider>
        <View style={styles.boot}>
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text style={styles.bootTxt}>Starting 3D Fashion Android...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar style="light" />

        {tailorMode ? (
          <TailorPortalScreen
            tailorSession={tailorSession}
            onTailorSessionChange={setTailorSession}
            onBackToUserApp={() => setTailorMode(false)}
            onOpenServerConfig={() => setServerModalOpen(true)}
          />
        ) : !user ? (
          <AuthScreen
            onSignedIn={async u => {
              setUser(u);
              setActiveTab('home');
              await refreshCloudWorkspace();
            }}
            onOpenTailorPortal={() => setTailorMode(true)}
            onOpenServerConfig={() => setServerModalOpen(true)}
          />
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }}>
              {activeTab === 'home' && (
                <HomeScreen
                  user={user}
                  designs={designs}
                  orders={orders}
                  refreshing={refreshing}
                  onRefresh={refreshCloudWorkspace}
                  onNavigate={setActiveTab}
                  onOpenDesign={d => {
                    setActiveDesign(d);
                    setActiveTab('studio');
                  }}
                  onDeleteDesign={async id => {
                    await deleteUserDesign(id).catch(() => {});
                    await refreshCloudWorkspace();
                  }}
                  onSendDesignToTailor={d => {
                    setActiveDesign(d);
                    setActiveTab('tailor');
                  }}
                  onSignOut={async () => {
                    await signOutUser();
                    setUser(null);
                    setDesigns([]);
                    setOrders([]);
                  }}
                  onOpenServerConfig={() => setServerModalOpen(true)}
                />
              )}

              {activeTab === 'studio' && (
                <Studio3DScreen
                  activeDesign={activeDesign}
                  onChangeDesign={setActiveDesign}
                  onSaveDesignToCloud={async d => {
                    await saveUserDesign(d);
                    await refreshCloudWorkspace();
                  }}
                  onSendSnapshotToVton={async (vtonPng, cat, title) => {
                    const uploaded = await uploadVtonImage({
                      filename: `3d_${title.replace(/[^a-z0-9]+/gi, '_')}.png`,
                      dataUrl: vtonPng,
                      kind: 'garment',
                    });
                    setVtonGarment(uploaded);
                    setVtonCategory(cat);
                    setVtonPhotoType('flat-lay');
                    setActiveTab('tryon');
                  }}
                  onDispatchToTailor={d => {
                    setActiveDesign(d);
                    setActiveTab('tailor');
                  }}
                />
              )}

              {activeTab === 'tryon' && (
                <TryOnScreen
                  preselectedGarment={vtonGarment}
                  preselectedPhotoType={vtonPhotoType}
                  preselectedCategory={vtonCategory}
                  preselectedPerson={vtonPerson}
                  onSendToStudio={() => setActiveTab('studio')}
                />
              )}

              {activeTab === 'advisor' && (
                <ColorAdvisorScreen
                  onApplyColorTo3D={(hex, zone, colorName) => {
                    const nextGarment =
                      zone === 'bottom' && !['Jeans', 'Trousers', 'Skirt'].includes(activeDesign.garment || '')
                        ? 'Trousers'
                        : activeDesign.garment || 'Polo Shirt';
                    setActiveDesign({
                      ...activeDesign,
                      title: `${colorName} ${nextGarment}`,
                      garment: nextGarment,
                      colors: {
                        ...(activeDesign.colors || { body: hex, sleeves: hex, collar: hex }),
                        body: hex,
                        sleeves: hex,
                        ...(zone === 'top' ? { collar: hex } : {}),
                      },
                    });
                    setActiveTab('studio');
                  }}
                  onUsePersonInTryOn={person => {
                    setVtonPerson(person);
                    setActiveTab('tryon');
                  }}
                />
              )}

              {activeTab === 'tailor' && (
                <SelectTailorScreen
                  user={user}
                  activeDesign={activeDesign}
                  onOrderCreated={async () => {
                    await refreshCloudWorkspace();
                    setActiveTab('home');
                  }}
                />
              )}
            </View>

            {/* Bottom Navigation matching Web Mobile Tabbar */}
            <View style={styles.tabbar}>
              {([
                ['home', 'Home'],
                ['advisor', 'Colours'],
                ['studio', '3D CAD'],
                ['tryon', 'Try-On'],
                ['tailor', 'Tailor'],
              ] as [ActiveTab, string][]).map(([key, label]) => {
                const active = activeTab === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.tabItem, active && styles.tabItemActive]}
                    onPress={() => setActiveTab(key)}
                  >
                    <Text style={[styles.tabLbl, active && styles.tabLblActive]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <ServerHostModal
          visible={serverModalOpen}
          onClose={() => setServerModalOpen(false)}
          onHostChanged={() => {
            if (user) refreshCloudWorkspace();
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  boot: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center', gap: 12 },
  bootTxt: { color: COLORS.textMuted, fontSize: 13 },
  tabbar: {
    flexDirection: 'row',
    backgroundColor: '#0e1118',
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 4,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
  tabItemActive: { backgroundColor: 'rgba(56, 189, 248, 0.16)' },
  tabLbl: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '700' },
  tabLblActive: { color: COLORS.primary, fontWeight: '800' },
});
