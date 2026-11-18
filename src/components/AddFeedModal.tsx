import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useStore } from '../store';
import { noFocusRing, radius, space, typeScale } from '../theme';

const SUGGESTIONS = [
  { label: '少数派', url: 'https://sspai.com/feed' },
  { label: '阮一峰', url: 'https://www.ruanyifeng.com/blog/atom.xml' },
  { label: 'Hacker News', url: 'https://hnrss.org/frontpage' },
  { label: '36 氪', url: 'https://36kr.com/feed' },
  { label: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
  { label: 'V2EX', url: 'https://www.v2ex.com/index.xml' },
];

export function AddFeedModal({
  visible,
  onClose,
  onAdded,
}: {
  visible: boolean;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const { palette, addFeed } = useStore();
  const insets = useSafeAreaInsets();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setUrl('');
    setError(null);
    onClose();
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await addFeed(url);
      setUrl('');
      onAdded?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败，请检查地址');
    } finally {
      setBusy(false);
    }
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
            <Text style={[styles.title, { color: palette.text }]}>添加订阅源</Text>
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              粘贴 RSS / Atom 地址，抓取只在本地进行。
            </Text>

            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: palette.surfaceAlt,
                  borderColor: error ? palette.danger : palette.border,
                },
              ]}
            >
              <TextInput
                value={url}
                onChangeText={(text) => {
                  setUrl(text);
                  if (error) setError(null);
                }}
                placeholder="https://example.com/feed"
                placeholderTextColor={palette.textFaint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="go"
                onSubmitEditing={submit}
                editable={!busy}
                style={[styles.input, noFocusRing, { color: palette.text }]}
              />
            </View>

            {error ? (
              <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>
            ) : null}

            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>热门推荐</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {SUGGESTIONS.map((item) => (
                <Pressable
                  key={item.url}
                  onPress={() => {
                    setUrl(item.url);
                    setError(null);
                  }}
                  style={({ pressed }) => [
                    styles.suggestion,
                    {
                      backgroundColor: palette.surfaceAlt,
                      borderColor: palette.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600' }}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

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
                disabled={busy || url.trim().length === 0}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: palette.accent,
                    opacity: busy || url.trim().length === 0 ? 0.45 : pressed ? 0.8 : 1,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={palette.accentText} />
                ) : (
                  <Text style={{ color: palette.accentText, fontSize: 14.5, fontWeight: '700' }}>
                    订阅
                  </Text>
                )}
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
  inputWrap: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: {
    height: 48,
    fontSize: 14,
  },
  error: {
    fontSize: 12,
    marginTop: -4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: space.xs,
  },
  chips: {
    gap: space.sm,
    paddingRight: space.lg,
  },
  suggestion: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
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