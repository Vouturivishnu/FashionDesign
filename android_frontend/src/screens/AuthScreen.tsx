import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getServerHost } from '../config';
import { signInUser, signUpUser } from '../services/api';
import { COLORS, RADIUS } from '../theme';
import { UserSession } from '../types/models';

interface Props {
  onSignedIn: (user: UserSession) => void;
  onOpenTailorPortal: () => void;
  onOpenServerConfig: () => void;
}

export function AuthScreen({
  onSignedIn,
  onOpenTailorPortal,
  onOpenServerConfig,
}: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneWarn, setPhoneWarn] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hostLabel, setHostLabel] = useState(getServerHost());

  useEffect(() => {
    const id = setInterval(() => {
      const current = getServerHost();
      setHostLabel(prev => (prev === current ? prev : current));
    }, 600);
    return () => clearInterval(id);
  }, []);

  const isValidIndianMobile = (digits: string) => /^[6789]\d{9}$/.test(digits);

  const handlePhoneChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
    if (digits.length > 0 && !/^[6789]/.test(digits)) {
      setPhoneWarn('Wrong number');
    } else {
      setPhoneWarn('');
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and password (at least 6 characters).');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setPhoneWarn('Wrong number');
      setError('Wrong number: enter 10 digits starting with 6, 7, 8, or 9.');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setLoading(true);
    try {
      const user =
        mode === 'signup'
          ? await signUpUser({ name, email, phone, password })
          : await signInUser({ email, phone, password });
      onSignedIn(user);
    } catch (e: any) {
      setError(e?.message || 'Unable to reach PHP + SQL backend.');
    } finally {
      setHostLabel(getServerHost());
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeTxt}>3D FASHION // MOBILE STUDIO</Text>
          </View>
          <TouchableOpacity style={styles.hostPill} onPress={onOpenServerConfig}>
            <Text style={styles.hostPillTxt}>Host: {hostLabel}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.heroTitle}>3D Apparel Engineering &amp; Tailoring Suite</Text>
        <Text style={styles.heroSub}>
          3D garment CAD, FASHN VTON v1.5 virtual try-on, CIE L*a*b* colour advisor, and bespoke Indian tailor dispatch — synced live with the web SQL backend.
        </Text>

        {/* Role Selector matching Web Login Page: User vs Tailor */}
        <View style={styles.roleBox}>
          <View style={styles.roleBtnActive}>
            <Text style={styles.roleTitleActive}>User / Designer</Text>
            <Text style={styles.roleSubActive}>Design, Try-On &amp; Order</Text>
          </View>
          <TouchableOpacity style={styles.roleBtn} onPress={onOpenTailorPortal}>
            <Text style={styles.roleTitle}>Tailor Workshop →</Text>
            <Text style={styles.roleSub}>Workshop Login &amp; Queue</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tab, mode === 'login' && styles.tabActive]}
              onPress={() => {
                setMode('login');
                setError('');
              }}
            >
              <Text style={[styles.tabTxt, mode === 'login' && styles.tabTxtActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'signup' && styles.tabActive]}
              onPress={() => {
                setMode('signup');
                setError('');
              }}
            >
              <Text style={[styles.tabTxt, mode === 'signup' && styles.tabTxtActive]}>
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'signup' && (
            <View style={styles.field}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Vishnu Sai"
                placeholderTextColor={COLORS.textDim}
                style={styles.input}
              />
            </View>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="designer@studio3d.com"
              placeholderTextColor={COLORS.textDim}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              value={phone}
              onChangeText={handlePhoneChange}
              placeholder="10-digit number (starts with 6, 7, 8, or 9)"
              placeholderTextColor={COLORS.textDim}
              keyboardType="number-pad"
              maxLength={10}
              style={styles.input}
            />
            {phoneWarn ? <Text style={styles.fieldErr}>{phoneWarn}</Text> : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 6 characters"
              placeholderTextColor={COLORS.textDim}
              secureTextEntry
              style={styles.input}
            />
          </View>

          {error ? <Text style={styles.err}>{error}</Text> : null}

          <TouchableOpacity
            style={styles.submitBtn}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#090b0f" />
            ) : (
              <Text style={styles.submitTxt}>
                {mode === 'signup' ? 'Create Account & Continue →' : 'Sign In & Continue →'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 44, paddingBottom: 40, gap: 14 },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeTxt: { color: COLORS.primary, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  hostPill: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  hostPillTxt: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', lineHeight: 30 },
  heroSub: { color: COLORS.textMuted, fontSize: 13, lineHeight: 19 },
  roleBox: { flexDirection: 'row', gap: 10 },
  roleBtnActive: {
    flex: 1,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  roleTitleActive: { color: '#fff', fontSize: 13.5, fontWeight: '800' },
  roleSubActive: { color: COLORS.primary, fontSize: 11, marginTop: 2 },
  roleBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  roleTitle: { color: COLORS.text, fontSize: 13.5, fontWeight: '700' },
  roleSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 16,
    gap: 12,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.sm,
    padding: 4,
    gap: 4,
  },
  tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 6 },
  tabActive: { backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.borderStrong },
  tabTxt: { color: COLORS.textMuted, fontWeight: '700', fontSize: 13 },
  tabTxtActive: { color: '#fff' },
  field: { gap: 5 },
  fieldErr: { color: COLORS.danger, fontSize: 11.5, fontWeight: '700' },
  label: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: COLORS.bg,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  err: {
    color: COLORS.danger,
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
    borderRadius: RADIUS.sm,
    padding: 10,
    fontSize: 12,
  },
  submitBtn: {
    backgroundColor: '#fff',
    borderRadius: RADIUS.sm,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  submitTxt: { color: '#090b0f', fontWeight: '800', fontSize: 14 },
});
