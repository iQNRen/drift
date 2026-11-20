import React, { useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

type Kind = 'bug' | 'idea';

const REPO = 'https://github.com/iQNRen/drift/issues/new';

export function FeedbackScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Kind>('bug');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const submit = () => {
    if (!title.trim() || !body.trim()) {
      showToast(t('feedback.empty'));
      return;
    }
    const env = `\n\n---\nDrift v${version} · ${Platform.OS} · ${Platform.Version}`;
    const issueTitle = `[${kind === 'bug' ? t('feedback.bugLabel') : t('feedback.ideaLabel')}] ${title.trim()}`;
    const url = `${REPO}?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(
      body.trim() + env
    )}`;
    Linking.openURL(url)
      .then(onClose)
      .catch(() => showToast(t('feedback.openFail')));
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
        <Text style={[styles.headerTitle, { color: palette.text }]}>{t('feedback.title')}</Text>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={palette.text} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: space.xl, gap: space.lg }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19 }}>
          {t('feedback.hint')}
        </Text>

        {/* 类型选择 */}
        <View style={styles.kindRow}>
          {(['bug', 'idea'] as Kind[]).map((item) => {
            const active = kind === item;
            return (
              <Pressable
                key={item}
                onPress={() => setKind(item)}
                style={[
                  styles.kindBtn,
                  { borderColor: active ? palette.accent : palette.border },
                  active && { backgroundColor: palette.accentSoft },
                ]}
              >
                <Ionicons
                  name={item === 'bug' ? 'bug-outline' : 'bulb-outline'}
                  size={15}
                  color={active ? palette.accent : palette.textMuted}
                />
                <Text
                  style={{
                    color: active ? palette.accent : palette.textMuted,
                    fontSize: 13,
                    fontWeight: '600',
                  }}
                >
                  {item === 'bug' ? t('feedback.bugLabel') : t('feedback.ideaLabel')}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
            {t('feedback.titleLabel')}
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('feedback.titlePlaceholder')}
            placeholderTextColor={palette.textFaint}
            style={[
              styles.input,
              { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt },
            ]}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
            {t('feedback.bodyLabel')}
          </Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            placeholder={t('feedback.bodyPlaceholder')}
            placeholderTextColor={palette.textFaint}
            style={[
              styles.input,
              styles.bodyInput,
              { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt },
            ]}
          />
        </View>

        <Pressable
          onPress={submit}
          style={({ pressed }) => [
            styles.submit,
            { backgroundColor: palette.accent, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="logo-github" size={16} color={palette.accentText} />
          <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13.5 }}>
            {t('feedback.submit')}
          </Text>
        </Pressable>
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
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindRow: {
    flexDirection: 'row',
    gap: space.sm,
  },
  kindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    fontSize: 13,
  },
  bodyInput: {
    minHeight: 140,
    textAlignVertical: 'top',
  },
  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.md,
    minHeight: 48,
  },
});
