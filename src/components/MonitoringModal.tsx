import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import {
  flush,
  getMonitoringCfg,
  loadMonitoringCfg,
  logEvent,
  saveMonitoringCfg,
  type MonitoringCfg,
} from '../lib/monitoring';
import { useStore } from '../store';
import { noFocusRing, radius, space, typeScale } from '../theme';

export function MonitoringModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<MonitoringCfg>(getMonitoringCfg());
  const [testing, setTesting] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    loadMonitoringCfg().then((c) => {
      setDraft(c);
      setFocused(null);
    });
  }, [visible]);

  const apply = (next: MonitoringCfg) => {
    setDraft(next);
    saveMonitoringCfg(next);
    return next;
  };

  const runTest = async () => {
    if (testing) return;
    if (!draft.endpoint.trim()) {
      showToast(t('monitoring.needEndpoint'));
      return;
    }
    setTesting(true);
    try {
      apply({ enabled: true, endpoint: draft.endpoint });
      logEvent('test', { note: 'monitoring test' });
      await flush();
      showToast(t('monitoring.testOk'));
    } catch {
      showToast(t('monitoring.testFail'));
    } finally {
      setTesting(false);
    }
  };

  const toggle = (next: boolean) => {
    apply({ ...draft, enabled: next });
    showToast(next ? t('monitoring.enabled') : t('monitoring.disabled'));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.flex}>
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: palette.surface,
                paddingBottom: Math.max(insets.bottom, space.lg) + space.md,
              },
            ]}
            onPress={() => undefined}
          >
            <View style={[styles.handle, { backgroundColor: palette.border }]} />
            <Text style={[styles.title, { color: palette.text }]}>
              {t('monitoring.title')}
            </Text>

            <ScrollView
              contentContainerStyle={{ gap: space.md }}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.hint, { color: palette.textMuted }]}>
                {t('monitoring.hint')}
              </Text>

              {/* 开关 */}
              <Pressable
                onPress={() => toggle(!draft.enabled)}
                accessibilityRole="switch"
                accessibilityState={{ checked: draft.enabled }}
                style={({ pressed }) => [styles.toggleRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={styles.toggleMain}>
                  <Text style={[styles.toggleTitle, { color: palette.text }]}>
                    {t('monitoring.enable')}
                  </Text>
                  <Text style={[styles.toggleDetail, { color: palette.textMuted }]}>
                    {t('monitoring.enableDetail')}
                  </Text>
                </View>
                <View
                  style={[
                    styles.switchTrack,
                    {
                      backgroundColor: draft.enabled ? palette.accent : palette.surfaceAlt,
                      borderColor: draft.enabled ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.switchKnob,
                      {
                        backgroundColor: draft.enabled ? '#FFFFFF' : palette.textMuted,
                        transform: [{ translateX: draft.enabled ? 20 : 0 }],
                      },
                    ]}
                  />
                </View>
              </Pressable>

              {/* 上报端点 */}
              <View style={{ gap: 5 }}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {t('monitoring.endpoint')}
                </Text>
                <View
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: palette.surfaceAlt,
                      borderColor: focused === 'endpoint' ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <TextInput
                    value={draft.endpoint}
                    onChangeText={(value) => setDraft((prev) => ({ ...prev, endpoint: value }))}
                    onEndEditing={() => apply(draft)}
                    placeholder={t('monitoring.endpointPlaceholder')}
                    placeholderTextColor={palette.textFaint}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    onFocus={() => setFocused('endpoint')}
                    onBlur={() => setFocused(null)}
                    style={[styles.input, noFocusRing, { color: palette.text }]}
                  />
                </View>
              </View>

              <Text style={[styles.footnote, { color: palette.textFaint }]}>
                {t('monitoring.footnote')}
              </Text>

              <View style={styles.actions}>
                <Pressable
                  onPress={runTest}
                  disabled={testing}
                  style={({ pressed }) => [
                    styles.testButton,
                    { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  {testing ? (
                    <ActivityIndicator size="small" color={palette.accentText} />
                  ) : (
                    <Ionicons name="flash-outline" size={13} color={palette.accentText} />
                  )}
                  <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                    {testing ? t('monitoring.testing') : t('monitoring.test')}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    maxHeight: '78%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.xs,
  },
  title: {
    fontSize: typeScale.headline + 2,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  hint: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  toggleMain: { flex: 1, gap: 2 },
  toggleTitle: { fontSize: 14.5, fontWeight: '600' },
  toggleDetail: { fontSize: 11.5 },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchKnob: { width: 20, height: 20, borderRadius: 10 },
  fieldLabel: { fontSize: 11.5, fontWeight: '600' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  input: { flex: 1, height: 44, fontSize: 13.5, padding: 0 },
  footnote: { fontSize: 11, lineHeight: 16 },
  actions: { flexDirection: 'row', paddingTop: space.xs },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
});
