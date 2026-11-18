import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
import { noFocusRing, radius, space, typeScale } from '../theme';

export function OpmlModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { palette, importOpml, showToast } = useStore();
  const insets = useSafeAreaInsets();
  const [xml, setXml] = useState('');
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setXml('');
    setFileName('');
    setError(null);
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const pickFile = async () => {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'text/xml',
          'application/xml',
          'text/x-opml',
          'application/octet-stream',
          '*/*',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setBusy(true);
      const content = await FileSystem.readAsStringAsync(asset.uri);
      setXml(content);
      setFileName(asset.name ?? 'OPML 文件');
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取文件失败');
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    const text = xml.trim();
    if (!text) {
      setError('请选择一个 .opml 文件，或粘贴 OPML 内容');
      return;
    }
    const outcome = importOpml(text);
    if (outcome.added === 0 && outcome.skipped === 0) {
      setError('没有识别到订阅源，请确认内容是 OPML 格式');
      return;
    }
    reset();
    showToast(
      outcome.added > 0
        ? `已导入 ${outcome.added} 个订阅源，下拉时间线即可抓取文章`
        : `这 ${outcome.skipped} 个订阅源都已经在列表里了`
    );
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable style={styles.overlay} onPress={close}>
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
            <Text style={[styles.title, { color: palette.text }]}>导入 OPML</Text>
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              支持 Feedly、Inoreader、NetNewsWire 等阅读器导出的订阅列表，重复的源会自动跳过。
            </Text>

            {Platform.OS !== 'web' ? (
              <Pressable
                onPress={pickFile}
                disabled={busy}
                style={({ pressed }) => [
                  styles.fileButton,
                  {
                    backgroundColor: palette.surfaceAlt,
                    borderColor: palette.border,
                    opacity: busy ? 0.5 : pressed ? 0.75 : 1,
                  },
                ]}
              >
                <View style={[styles.fileGlyph, { borderColor: palette.accent }]}>
                  <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '800' }}>OPML</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
                    {fileName || '选择 .opml 文件'}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                    {fileName ? '文件已读取，可以直接导入' : '从文件管理器中选择'}
                  </Text>
                </View>
                {busy ? <ActivityIndicator size="small" color={palette.accent} /> : null}
              </Pressable>
            ) : (
              <Text style={[styles.webHint, { color: palette.textFaint }]}>
                Web 预览下请直接粘贴 OPML 文本，真实设备上可以选文件。
              </Text>
            )}

            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
              {Platform.OS === 'web' ? 'OPML 内容' : '或粘贴 OPML 内容'}
            </Text>
            <TextInput
              value={xml}
              onChangeText={(text) => {
                setXml(text);
                setError(null);
              }}
              placeholder='<?xml version="1.0"?> <opml version="2.0">…'
              placeholderTextColor={palette.textFaint}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.textArea,
                noFocusRing,
                {
                  color: palette.text,
                  backgroundColor: palette.surfaceAlt,
                  borderColor: error ? palette.danger : palette.border,
                },
              ]}
            />

            {error ? (
              <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
            ) : null}

            {/* 操作区右对齐横排，不用通栏按钮 */}
            <View style={styles.footer}>
              <Pressable
                onPress={close}
                hitSlop={8}
                style={({ pressed }) => [styles.ghostButton, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={{ color: palette.textMuted, fontSize: 14, fontWeight: '600' }}>
                  取消
                </Text>
              </Pressable>
              <Pressable
                onPress={submit}
                disabled={busy}
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: palette.accent, opacity: busy ? 0.5 : pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={{ color: palette.accentText, fontSize: 14.5, fontWeight: '700' }}>
                  导入订阅源
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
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
    gap: space.md,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.xs,
  },
  title: {
    fontSize: typeScale.headline + 3,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  hint: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  fileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  fileGlyph: {
    width: 46,
    height: 46,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webHint: {
    fontSize: 11.5,
    lineHeight: 17,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: space.xs,
  },
  textArea: {
    minHeight: 96,
    maxHeight: 160,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: space.md,
    fontSize: 11.5,
    lineHeight: 16,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.md,
    marginTop: space.xs,
  },
  ghostButton: {
    height: 42,
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  primaryButton: {
    height: 42,
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});