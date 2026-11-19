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
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../lib/i18n';
import { categoryIconWith } from '../lib/categoryIcon';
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

// RSSHub 生成源：把任意网页转成 RSS。填公共实例 https://rsshub.app/... 即可
const RHUB_SUGGESTIONS = [
  { label: '少数派', url: 'https://rsshub.app/sspai' },
  { label: '豆瓣热映', url: 'https://rsshub.app/douban/movie/nowplaying' },
  { label: 'GitHub Trending', url: 'https://rsshub.app/github/trending' },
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
  const { palette, addFeed, categories } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [url, setUrl] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  const close = () => {
    if (busy) return;
    setUrl('');
    setCategoryId(null);
    setError(null);
    onClose();
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await addFeed(url, categoryId);
      setUrl('');
      setCategoryId(null);
      onAdded?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('addFeed.error'));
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
            <Text style={[styles.title, { color: palette.text }]}>{t('addFeed.title')}</Text>
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              {t('addFeed.hint')}
            </Text>

            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: palette.surface,
                  borderColor: error ? palette.danger : focused ? palette.accent : palette.border,
                },
              ]}
            >
              <TextInput
                value={url}
                onChangeText={(text) => {
                  setUrl(text);
                  if (error) setError(null);
                }}
                placeholder={t('addFeed.urlPlaceholder')}
                placeholderTextColor={palette.textFaint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="go"
                onSubmitEditing={submit}
                editable={!busy}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                style={[styles.input, noFocusRing, { color: palette.text }]}
              />
            </View>

            {error ? (
              <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>
            ) : null}

            {/* 选择分类（默认未分类） */}
            <View style={{ gap: space.sm }}>
              <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
                {t('addFeed.category')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
                keyboardShouldPersistTaps="handled"
              >
                <Pressable
                  onPress={() => setCategoryId(null)}
                  style={({ pressed }) => [
                    styles.suggestion,
                    {
                      backgroundColor: categoryId === null ? palette.accent : palette.surfaceAlt,
                      borderColor: categoryId === null ? palette.accent : palette.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name="albums-outline"
                    size={14}
                    color={categoryId === null ? palette.accentText : palette.text}
                  />
                  <Text
                    style={{
                      color: categoryId === null ? palette.accentText : palette.text,
                      fontSize: 12.5,
                      fontWeight: '600',
                    }}
                  >
                    {t('addFeed.uncategorized')}
                  </Text>
                </Pressable>
                {(categories ?? []).map((cat) => {
                  const selected = categoryId === cat.id;
                  const { icon } = categoryIconWith(cat.name, cat.icon);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={({ pressed }) => [
                        styles.suggestion,
                        {
                          backgroundColor: selected ? palette.accent : palette.surfaceAlt,
                          borderColor: selected ? palette.accent : palette.border,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name={icon}
                        size={14}
                        color={selected ? palette.accentText : palette.text}
                      />
                      <Text
                        style={{
                          color: selected ? palette.accentText : palette.text,
                          fontSize: 12.5,
                          fontWeight: '600',
                        }}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
              {t('addFeed.popular')}
            </Text>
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

            {/* RSSHub 生成源：任意网页转 RSS */}
            <View style={{ gap: space.sm }}>
              <View style={{ gap: 3 }}>
                <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
                  {t('addFeed.rsshub')}
                </Text>
                <Text style={{ color: palette.textFaint, fontSize: 11, lineHeight: 15 }}>
                  {t('addFeed.rsshubHint')}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
              >
                {RHUB_SUGGESTIONS.map((item) => (
                  <Pressable
                    key={item.url}
                    onPress={() => {
                      setUrl(item.url);
                      setError(null);
                    }}
                    style={({ pressed }) => [
                      styles.suggestion,
                      {
                        backgroundColor: palette.accentSoft,
                        borderColor: palette.accent,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="flash-outline" size={13} color={palette.accent} />
                    <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '600' }}>
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* 操作区右对齐横排，不用通栏按钮 */}
            <View style={styles.footer}>
              <Pressable
                onPress={close}
                hitSlop={8}
                style={({ pressed }) => [styles.ghostButton, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={{ color: palette.textMuted, fontSize: 14, fontWeight: '600' }}>
                  {t('common.cancel')}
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
                    {t('addFeed.subscribe')}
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
    height: 44,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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