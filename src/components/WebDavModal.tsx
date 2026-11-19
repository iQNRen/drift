import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { noFocusRing, radius, space, typeScale } from '../theme';
import {
  DEFAULT_WEBDAV,
  downloadBackup,
  loadWebDavConfig,
  normalizeBaseUrl,
  saveWebDavConfig,
  testConnection,
  uploadBackup,
  type WebDavConfig,
} from '../lib/webdav';

type BusyKind = 'test' | 'upload' | 'restore' | null;

export function WebDavModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { palette, getSnapshot, applyBackup, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [config, setConfig] = useState<WebDavConfig>(DEFAULT_WEBDAV);
  const [busy, setBusy] = useState<BusyKind>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    loadWebDavConfig().then((stored) => {
      if (alive) setConfig(stored);
    });
    return () => {
      alive = false;
    };
  }, [visible]);

  const update = (key: keyof WebDavConfig, value: string) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
    if (status) setStatus(null);
  };

  const run = async (kind: Exclude<BusyKind, null>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    setStatus(null);
    try {
      const normalized: WebDavConfig = {
        ...config,
        baseUrl: normalizeBaseUrl(config.baseUrl),
      };
      await saveWebDavConfig(normalized);
      setConfig(normalized);

      if (kind === 'test') {
        await testConnection(normalized);
        setStatus(t('webdav.testOk'));
        return;
      }

      if (kind === 'upload') {
        const snapshot = getSnapshot();
        await uploadBackup(normalized, snapshot);
        setStatus(t('webdav.uploaded', { feeds: snapshot.feeds.length, articles: snapshot.articles.length }));
        showToast(t('webdav.uploadedToast'));
        return;
      }

      const payload = await downloadBackup(normalized);
      applyBackup(payload);
      setStatus(t('webdav.restored', { feeds: payload.feeds.length, articles: payload.articles.length }));
      showToast(t('webdav.restoredToast'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('webdav.operateFail'));
    } finally {
      setBusy(null);
    }
  };

  const confirmRestore = () => {
    if (Platform.OS === 'web') {
      run('restore');
      return;
    }
    Alert.alert(
      t('webdav.restoreTitle'),
      t('webdav.restoreMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('webdav.overwriteRestore'), style: 'destructive', onPress: () => run('restore') },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable style={styles.overlay} onPress={busy ? undefined : onClose}>
          <Pressable
            style={[styles.sheet, { backgroundColor: palette.surface }]}
            onPress={() => undefined}
          >
            <View style={[styles.handle, { backgroundColor: palette.border }]} />
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: palette.text }]}>{t('webdav.title')}</Text>
              <Pressable onPress={busy ? undefined : onClose} hitSlop={10}>
                <Text style={{ color: palette.textMuted, fontSize: 13, fontWeight: '600' }}>{t('common.close')}</Text>
              </Pressable>
            </View>
            <Text style={[styles.hint, { color: palette.textMuted }]}>{t('webdav.hint')}</Text>

            <ScrollView
              style={{ maxHeight: 430 }}
              contentContainerStyle={{
                gap: space.md,
                paddingBottom: Math.max(insets.bottom, space.lg),
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.presets}>
                <Text
                  style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '700' }}
                >
                  {t('webdav.quickFill')}
                </Text>
                <Pressable
                  onPress={() => {
                    const next = {
                      ...config,
                      baseUrl: 'https://dav.jianguoyun.com/dav/',
                      path: config.path || 'drift/backup.json',
                    };
                    setConfig(next);
                    saveWebDavConfig(next);
                    setStatus(t('webdav.nutstoreFilled'));
                    setError(null);
                  }}
                  style={({ pressed }) => [
                    styles.presetChip,
                    { backgroundColor: palette.surfaceAlt, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={[styles.presetDot, { backgroundColor: '#2FB344' }]} />
                  <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '600' }}>
                    {t('webdav.nutstore')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const next = { ...config, baseUrl: '' };
                    setConfig(next);
                    saveWebDavConfig(next);
                    setStatus(null);
                    setError(null);
                  }}
                  style={({ pressed }) => [
                    styles.presetChip,
                    { backgroundColor: palette.surfaceAlt, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                    {t('webdav.custom')}
                  </Text>
                </Pressable>
              </View>

              <Field
                label={t('webdav.serverUrl')}
                value={config.baseUrl}
                onChangeText={(text) => update('baseUrl', text)}
                placeholder="https://dav.jianguoyun.com/dav/"
                palette={palette}
                keyboardType="url"
              />
              <Field
                label={t('webdav.username')}
                value={config.username}
                onChangeText={(text) => update('username', text)}
                placeholder="you@example.com"
                palette={palette}
              />
              <Field
                label={t('webdav.password')}
                value={config.password}
                onChangeText={(text) => update('password', text)}
                placeholder={t('webdav.appPasswordPlaceholder')}
                palette={palette}
                secureTextEntry
              />
              <Field
                label={t('webdav.backupPath')}
                value={config.path}
                onChangeText={(text) => update('path', text)}
                placeholder="drift/backup.json"
                palette={palette}
              />

              <Pressable
                onPress={() => {
                  const next = { ...config, autoSync: !config.autoSync };
                  setConfig(next);
                  saveWebDavConfig(next);
                }}
                style={styles.switchRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
                    {t('webdav.autoSync')}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                    {t('webdav.autoSyncDetail')}
                  </Text>
                </View>
                <View
                  style={[
                    styles.switchTrack,
                    {
                      backgroundColor: config.autoSync ? palette.accent : palette.surfaceAlt,
                      borderColor: config.autoSync ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.switchKnob,
                      {
                        backgroundColor: config.autoSync ? '#FFFFFF' : palette.textMuted,
                        transform: [{ translateX: config.autoSync ? 20 : 0 }],
                      },
                    ]}
                  />
                </View>
              </Pressable>

              {error ? (
                <Text style={{ color: palette.danger, fontSize: 12, lineHeight: 18 }}>{error}</Text>
              ) : status ? (
                <Text style={{ color: palette.accent, fontSize: 12, lineHeight: 18, fontWeight: '600' }}>
                  {status}
                </Text>
              ) : null}

              <View style={styles.actions}>
                <Pressable
                  onPress={() => run('test')}
                  disabled={busy !== null}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    {
                      backgroundColor: palette.surfaceAlt,
                      opacity: busy ? 0.5 : pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  {busy === 'test' ? (
                    <ActivityIndicator size="small" color={palette.accent} />
                  ) : (
                    <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '700' }}>
                      {t('webdav.test')}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => run('upload')}
                  disabled={busy !== null}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: palette.accent, opacity: busy ? 0.5 : pressed ? 0.8 : 1 },
                  ]}
                >
                  {busy === 'upload' ? (
                    <ActivityIndicator size="small" color={palette.accentText} />
                  ) : (
                    <Text style={{ color: palette.accentText, fontSize: 12.5, fontWeight: '700' }}>
                      {t('webdav.upload')}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={confirmRestore}
                  disabled={busy !== null}
                  style={({ pressed }) => [
                    styles.restoreButton,
                    { borderColor: palette.border, opacity: busy ? 0.5 : pressed ? 0.7 : 1 },
                  ]}
                >
                  {busy === 'restore' ? (
                    <ActivityIndicator size="small" color={palette.danger} />
                  ) : (
                    <Text style={{ color: palette.danger, fontSize: 12.5, fontWeight: '700' }}>
                      {t('webdav.restore')}
                    </Text>
                  )}
                </Pressable>
              </View>

              <Text style={[styles.footnote, { color: palette.textFaint }]}>
                {t('webdav.footnote')}
              </Text>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  palette,
  secureTextEntry,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  palette: ReturnType<typeof useStore>['palette'];
  secureTextEntry?: boolean;
  keyboardType?: 'url' | 'default';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          noFocusRing,
          {
            color: palette.text,
            backgroundColor: palette.surface,
            borderColor: focused ? palette.accent : palette.border,
          },
        ]}
      />
    </View>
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
    maxHeight: '92%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: typeScale.headline + 3,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: space.xs,
    marginBottom: space.md,
  },
  input: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  presets: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  presetDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xs,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'center',
  },
  switchKnob: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.xs,
  },
  secondaryButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footnote: {
    fontSize: 10.5,
    lineHeight: 16,
    textAlign: 'center',
  },
});