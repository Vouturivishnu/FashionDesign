import React, { useEffect, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  DEFAULT_SERVER_HOST,
  LAN_HINT_HOST,
  getPhpBaseUrl,
  getServerHost,
  getVtonBaseUrl,
  saveServerHost,
} from '../config';
import { checkPhpHealth } from '../services/api';
import { COLORS, RADIUS } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  onHostChanged: () => void;
}

export function ServerHostModal({ visible, onClose, onHostChanged }: Props) {
  const [hostInput, setHostInput] = useState(getServerHost());
  const [testMsg, setTestMsg] = useState('');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (visible) {
      setHostInput(getServerHost());
      setTestMsg('');
    }
  }, [visible]);

  const handleSaveAndTest = async (custom?: string) => {
    const clean = await saveServerHost(custom ?? hostInput);
    setHostInput(clean);
    setTesting(true);
    setTestMsg('Testing PHP + SQL & FASHN VTON backends...');
    try {
      const [phpRes, vtonRes] = await Promise.allSettled([
        checkPhpHealth(),
        fetch(`${getVtonBaseUrl(clean)}/api/status`).then(r => r.json()),
      ]);
      const phpOk = phpRes.status === 'fulfilled' && phpRes.value?.ok;
      const vtonOk = vtonRes.status === 'fulfilled' && vtonRes.value?.ready_for_inference;
      setTestMsg(
        `PHP+SQL (${getPhpBaseUrl(clean)}): ${phpOk ? 'ONLINE' : 'OFFLINE'}\n` +
          `FASHN VTON (${getVtonBaseUrl(clean)}): ${vtonOk ? 'READY' : 'OFFLINE'}`
      );
      onHostChanged();
    } catch (e: any) {
      setTestMsg(e?.message || 'Connection check failed.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Backend Server Host</Text>
          <Text style={styles.sub}>
            Android shares the exact PHP+SQL (:8765), FASHN VTON (:8766), and 3D WebGL (:8000) backends used by the Web app.
          </Text>

          <Text style={styles.label}>Host IP / Address</Text>
          <TextInput
            value={hostInput}
            onChangeText={setHostInput}
            placeholder="10.0.2.2 or 192.168.x.x"
            placeholderTextColor={COLORS.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          <View style={styles.presetRow}>
            <TouchableOpacity
              style={styles.chip}
              onPress={() => handleSaveAndTest(DEFAULT_SERVER_HOST)}
            >
              <Text style={styles.chipText}>Emulator ({DEFAULT_SERVER_HOST})</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.chip}
              onPress={() => handleSaveAndTest(LAN_HINT_HOST)}
            >
              <Text style={styles.chipText}>Wi-Fi LAN ({LAN_HINT_HOST})</Text>
            </TouchableOpacity>
          </View>

          {testMsg ? <Text style={styles.status}>{testMsg}</Text> : null}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.btnGhost} onPress={onClose}>
              <Text style={styles.btnGhostTxt}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => handleSaveAndTest()}
              disabled={testing}
            >
              <Text style={styles.btnPrimaryTxt}>
                {testing ? 'Checking...' : 'Save & Test'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 18,
    gap: 10,
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12.5, lineHeight: 18 },
  label: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '700', marginTop: 4 },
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
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipText: { color: COLORS.primary, fontSize: 11.5, fontWeight: '600' },
  status: {
    backgroundColor: COLORS.bg,
    color: COLORS.success,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    borderRadius: RADIUS.sm,
    padding: 10,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  btnGhost: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  btnGhostTxt: { color: COLORS.textMuted, fontWeight: '600' },
  btnPrimary: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
  },
  btnPrimaryTxt: { color: '#090b0f', fontWeight: '800' },
});
