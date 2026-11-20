import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebScanner } from '../components/WebScanner';
import { useI18n } from '../lib/i18n';
import {
  buildMigratePayload,
  decodeMigrate,
  encodeMigrate,
  toQRText,
} from '../lib/migrate';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

type Mode = 'scan' | 'generate';

export function MigrateScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, getSnapshot, applyMigrate, feeds, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('generate');
  const [perm, requestPerm] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [pasteText, setPasteText] = useState('');
  const [importing, setImporting] = useState(false);
  const importedOnce = useRef(false);

  // 二维码文本派生（打开时由父组件重挂初始化，无 setState-in-effect）
  const { qrText, qrError } = useMemo<{ qrText: string | null; qrError: string | null }>(() => {
    if (!visible || mode !== 'generate') return { qrText: null, qrError: null };
    try {
      return { qrText: toQRText(buildMigratePayload(getSnapshot())), qrError: null };
    } catch (err) {
      return { qrText: null, qrError: err instanceof Error ? err.message : String(err) };
    }
  }, [visible, mode, getSnapshot]);

  const doImport = useCallback(
    (text: string) => {
      if (importedOnce.current) return;
      try {
        const payload = decodeMigrate(text);
        applyMigrate(payload);
        importedOnce.current = true;
        showToast(t('migrate.imported', { n: payload.feeds.length }));
      } catch (err) {
        showToast(err instanceof Error ? err.message : t('migrate.invalidCode'));
      }
    },
    [applyMigrate, showToast, t]
  );

  const onBarcodeScanned = useCallback(
    ({ data }: { data: string }) => {
      if (!data || !scanning) return;
      setScanning(false);
      setImporting(true);
      doImport(data);
      setImporting(false);
    },
    [scanning, doImport]
  );

  const onPasteImport = () => {
    if (!pasteText.trim()) {
      showToast(t('migrate.emptyCode'));
      return;
    }
    setImporting(true);
    doImport(pasteText.trim());
    setImporting(false);
  };

  if (!visible) return null;

  return (
    <View
      style={[
        styles.overlay,
        { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('migrate.title')}</Text>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={palette.text} />
        </Pressable>
      </View>

      {/* 模式切换 */}
      <View style={styles.modeRow}>
        <Pressable
          onPress={() => setMode('scan')}
          style={[styles.modeBtn, mode === 'scan' && { backgroundColor: palette.accentSoft, borderColor: palette.accent }]}
        >
          <Ionicons name="scan-outline" size={16} color={mode === 'scan' ? palette.accent : palette.textMuted} />
          <Text style={{ color: mode === 'scan' ? palette.accent : palette.textMuted, fontSize: 13, fontWeight: '600' }}>
            {t('migrate.scanTab')}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('generate')}
          style={[styles.modeBtn, mode === 'generate' && { backgroundColor: palette.accentSoft, borderColor: palette.accent }]}
        >
          <Ionicons name="qr-code-outline" size={16} color={mode === 'generate' ? palette.accent : palette.textMuted} />
          <Text style={{ color: mode === 'generate' ? palette.accent : palette.textMuted, fontSize: 13, fontWeight: '600' }}>
            {t('migrate.generateTab')}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {mode === 'scan' ? (
          <>
            <Text style={[styles.desc, { color: palette.textMuted }]}>
              {t('migrate.scanHint')}
            </Text>

            {/* 相机扫码：原生走 expo-camera，web 走 getUserMedia + BarcodeDetector */}
            {Platform.OS !== 'web' ? (
              <View style={[styles.cameraWrap, { borderColor: palette.border }]}>
                {perm && perm.granted ? (
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={scanning ? onBarcodeScanned : undefined}
                  />
                ) : (
                  <View style={styles.cameraPlaceholder}>
                    <Ionicons name="camera-outline" size={30} color={palette.textFaint} />
                    <Text style={{ color: palette.textMuted, fontSize: 12.5, textAlign: 'center', marginTop: 8 }}>
                      {t('migrate.cameraPermission')}
                    </Text>
                    <Pressable
                      onPress={() => requestPerm()}
                      style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
                    >
                      <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13 }}>
                        {t('migrate.grantCamera')}
                      </Text>
                    </Pressable>
                  </View>
                )}
                {scanning && perm?.granted ? (
                  <View pointerEvents="none" style={styles.scanOverlay}>
                    <View style={[styles.scanFrame, { borderColor: palette.accent }]} />
                  </View>
                ) : null}
              </View>
            ) : (
              <WebScanner
                onScanned={(data) => onBarcodeScanned({ data })}
                deniedText={t('migrate.cameraPermission')}
                retryText={t('migrate.grantCamera')}
                unsupportedText={t('migrate.cameraUnsupported')}
                startingText={t('migrate.cameraStarting')}
                errorText={t('migrate.cameraError')}
                noCameraText={t('migrate.cameraError')}
              />
            )}

            {/* 手动粘贴导入（web 端为主，移动端兜底） */}
            <View style={{ gap: space.sm }}>
              <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
                {t('migrate.manualTitle')}
              </Text>
              <TextInput
                value={pasteText}
                onChangeText={setPasteText}
                multiline
                placeholder={t('migrate.manualPlaceholder')}
                placeholderTextColor={palette.textFaint}
                style={[
                  styles.input,
                  { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt },
                ]}
              />
              <Pressable
                onPress={onPasteImport}
                disabled={importing}
                style={[styles.primaryBtn, { backgroundColor: palette.accent, opacity: importing ? 0.6 : 1 }]}
              >
                {importing ? (
                  <ActivityIndicator size="small" color={palette.accentText} />
                ) : (
                  <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13 }}>
                    {t('migrate.importBtn')}
                  </Text>
                )}
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.desc, { color: palette.textMuted }]}>
              {t('migrate.generateHint', { count: feeds.length })}
            </Text>

            <View
              style={[
                styles.qrBox,
                { borderColor: palette.border, backgroundColor: palette.surface },
              ]}
            >
              {qrText ? (
                <QRCode value={qrText} size={260} />
              ) : qrError ? (
                <View style={styles.cameraPlaceholder}>
                  <Ionicons name="alert-circle-outline" size={26} color={palette.danger} />
                  <Text style={{ color: palette.danger, fontSize: 12.5, textAlign: 'center', marginTop: 8 }}>
                    {qrError}
                  </Text>
                </View>
              ) : (
                <ActivityIndicator color={palette.accent} />
              )}
            </View>

            {qrText ? (
              <Pressable
                onPress={() => {
                  const text = encodeMigrate(buildMigratePayload(getSnapshot()));
                  setPasteText(text);
                  setMode('scan');
                  showToast(t('migrate.copiedCode'));
                }}
                style={[styles.secondaryBtn, { borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
                  {t('migrate.useCodeManual')}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  headerTitle: {
    fontSize: typeScale.title,
    fontWeight: '800',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
    marginBottom: space.md,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
  },
  cameraWrap: {
    height: 320,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cameraPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    gap: 6,
  },
  scanOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFrame: {
    width: 220,
    height: 220,
    borderWidth: 2,
    borderRadius: radius.lg,
  },
  input: {
    minHeight: 84,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: radius.pill,
    minHeight: 44,
    minWidth: 132,
    alignSelf: 'center',
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'center',
  },
  qrBox: {
    alignSelf: 'center',
    width: 300,
    height: 300,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
});
