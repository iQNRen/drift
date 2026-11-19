import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
  fetchRemoteConfig,
  getRemoteCfg,
  loadRemoteCfg,
  saveRemoteCfg,
  type RemoteConfigCfg,
} from '../lib/remoteConfig';
import { useStore } from '../store';
import { noFocusRing, radius, space, typeScale } from '../theme';

export function RemoteConfigModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, showToast, applyRemoteConfig } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<RemoteConfigCfg>(getRemoteCfg());
  const [applying, setApplying] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    loadRemoteCfg().then((c) => {
      setDraft(c);
      setFocused(null);
    });
  }, [visible]);

  const apply = (next: RemoteConfigCfg) => {
    setDraft(next);
    saveRemoteCfg(next);
  };

  const runApply = async () => {
    if (applying) return;
    if (!draft.endpoint.trim()) {
      showToast(t('remote.needEndpoint'));
      return;
    }
    setApplying(true);
    apply({ enabled: true, endpoint: draft.endpoint });
    try {
      const cfg = await fetchRemoteConfig();
      if (cfg) {
        applyRemoteConfig(cfg);
        showToast(t('remote.applied'));
      } else {
        showToast(t('remote.noConfig'));
      }
    } finally {
      setApplying(false);
    }
  };

  const toggle = (next: boolean) => {
    apply({ ...draft, enabled: next });
    showToast(next ? t('remote.enabled') : t('remote.disabled'));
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
            <Text style={[styles.title, { color: palette.text }]}>{t('remote.title')}</Text>

            <ScrollView
              contentContainerStyle={{ gap: space.md }}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.hint, { color: palette.textMuted }]}>{t('remote.hint')}</Text>

              <Pressable
                onPress={() => toggle(!draft.enabled)}
                accessibilityRole="switch"
                accessibilityState={{ checked: draft.enabled }}
                style={({ pressed }) => [styles.toggleRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={styles.toggleMain}>
                  <Text style={[styles.toggleTitle, { color: palette.text }]}>
                    {t('remote.enable')}
                  </Text>
                  <Text style={[styles.toggleDetail, { color: palette.textMuted }]}>
                    {t('remote.enableDetail')}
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

              <View style={{ gap: 5 }}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {t('remote.endpoint')}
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
                    placeholder={t('remote.endpointPlaceholder')}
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
                {t('remote.footnote')}
              </Text>

              <View style={styles.actions}>
                <Pressable
                  onPress={runApply}
                  disabled={applying}
                  style={({ pressed }) => [
                    styles.testButton,
                    { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  {applying ? (
                    <ActivityIndicator size="small" color={palette.accentText} />
                  ) : (
                    <Ionicons name="cloud-download-outline" size={13} color={palette.accentText} />
                  )}
                  <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                    {applying ? t('remote.applying') : t('remote.apply')}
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
  hint: { fontSize: 12.5, lineHeight: 18 },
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
