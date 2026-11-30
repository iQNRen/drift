import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { FeedAvatar } from './FeedAvatar';
import { space, noFocusRing } from '../theme';
import type { Feed } from '../types';

/**
 * 编辑订阅源弹层：可修改名字（title）与链接（url）。
 * 父组件以 key={feed.id} 重挂，每次打开取最新值，避免 effect 里 setState。
 */
export function FeedEditModal({
  visible,
  feed,
  onClose,
  onSave,
}: {
  visible: boolean;
  feed: Feed | null;
  onClose: () => void;
  onSave: (id: string, patch: { title?: string; url?: string }) => void;
}) {
  const { palette } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [titleText, setTitleText] = useState(feed?.title ?? '');
  const [urlText, setUrlText] = useState(feed?.url ?? '');
  const titleRef = useRef<React.ElementRef<typeof TextInput>>(null);

  // 打开即聚焦「名称」输入框并全选，直接编辑，无需再点一下（Modal 动画期间 autoFocus 偶尔不生效）
  useEffect(() => {
    if (!visible || !feed) return;
    const timer = setTimeout(() => {
      titleRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, [visible, feed]);

  if (!feed) return null;

  const canSave = titleText.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    onSave(feed.id, { title: titleText, url: urlText });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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

          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>{t('feeds.editFeed')}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              style={({ pressed }) => [
                styles.close,
                { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="close" size={15} color={palette.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.avatarWrap}>
              <FeedAvatar feed={feed} size={40} />
            </View>

            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
              {t('feeds.feedName')}
            </Text>
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <TextInput
                ref={titleRef}
                value={titleText}
                onChangeText={setTitleText}
                placeholder={t('feeds.feedName')}
                placeholderTextColor={palette.textFaint}
                returnKeyType="done"
                autoFocus
                selectTextOnFocus
                style={[styles.input, { color: palette.text }, noFocusRing]}
              />
            </View>

            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
              {t('feeds.feedUrl')}
            </Text>
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <TextInput
                value={urlText}
                onChangeText={setUrlText}
                placeholder={t('feeds.feedUrl')}
                placeholderTextColor={palette.textFaint}
                returnKeyType="done"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                onSubmitEditing={save}
                style={[styles.input, { color: palette.text }, noFocusRing]}
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.cancel,
                { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={{ color: palette.textMuted, fontSize: 14, fontWeight: '600' }}>
                {t('common.cancel')}
              </Text>
            </Pressable>
            <Pressable
              onPress={save}
              disabled={!canSave}
              style={({ pressed }) => [
                styles.save,
                {
                  backgroundColor: palette.accent,
                  opacity: !canSave ? 0.4 : pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={{ color: palette.accentText, fontSize: 14, fontWeight: '700' }}>
                {t('common.save')}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    gap: space.sm,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarWrap: {
    alignItems: 'center',
    paddingVertical: space.sm,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: space.xs,
  },
  inputWrap: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
  },
  input: {
    fontSize: 14,
    paddingVertical: 11,
  },
  footer: {
    flexDirection: 'row',
    gap: space.md,
    marginTop: space.md,
  },
  cancel: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
