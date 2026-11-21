import React, { useCallback } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '../components/EmptyState';
import { Tip } from '../components/Tip';
import { relativeTime } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { TrashItem } from '../types';

/** 回收站：已删除的文章与笔记，可恢复或彻底删除（独立于收藏页） */
export function TrashScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, trash, clearTrash, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  const confirmClearTrash = useCallback(() => {
    Alert.alert(
      t('saved.clearTrashConfirmTitle'),
      t('saved.clearTrashConfirm', { n: trash.length }),
      [
        { text: t('saved.clearTrashCancel'), style: 'cancel' },
        {
          text: t('saved.clearTrash'),
          style: 'destructive',
          onPress: () => {
            clearTrash();
            showToast(t('saved.clearTrashOk'));
          },
        },
      ]
    );
  }, [clearTrash, showToast, t, trash.length]);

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
          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {t('saved.tabTrash')}
          </Text>
        </View>
        {trash.length > 0 ? (
          <Tip label={t('saved.clearTrash')}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('saved.clearTrash')}
              onPress={confirmClearTrash}
              style={({ pressed }) => [styles.clearBtn, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="trash-bin-outline" size={15} color={palette.danger} />
              <Text style={{ color: palette.danger, fontSize: 12, fontWeight: '600' }}>
                {t('saved.clearTrash')}
              </Text>
            </Pressable>
          </Tip>
        ) : null}
      </View>

      <FlatList
        data={trash}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: space.xl, gap: space.md }}
        renderItem={({ item }) => (
          <TrashRow item={item} />
        )}
        ListEmptyComponent={
          <EmptyState
            glyph="🗑"
            title={t('saved.trashEmpty')}
            description={t('saved.trashEmptyDesc')}
          />
        }
      />
    </View>
  );
}

/** 回收站单行：类型标识 + 内容 + 恢复/彻底删除 */
export function TrashRow({ item }: { item: TrashItem }) {
  const { palette, restoreTrash, purgeTrash, showToast } = useStore();
  const { t } = useI18n();
  const isArticle = item.kind === 'article';
  const title = isArticle ? item.article?.title ?? '' : item.note?.text ?? '';
  const meta = isArticle
    ? item.article?.summary || t('saved.trashKindArticle')
    : `${t('saved.trashKindNote')} · ${item.note?.articleTitle ?? ''}`;

  return (
    <View
      style={[styles.trashCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.trashTitleRow}>
          <Ionicons
            name={isArticle ? 'star-outline' : 'create-outline'}
            size={13}
            color={palette.accent}
          />
          <Text numberOfLines={2} style={[styles.trashTitle, { color: palette.text }]}>
            {title}
          </Text>
        </View>
        <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 11.5 }}>
          {meta}
        </Text>
        <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
          {relativeTime(item.deletedAt)}
        </Text>
      </View>
      <View style={styles.trashActions}>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('saved.restore')}
          onPress={() => {
            restoreTrash(item.id);
            showToast(t('saved.restoreOk'));
          }}
          style={({ pressed }) => [
            styles.trashBtn,
            { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="refresh-outline" size={15} color={palette.accent} />
        </Pressable>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('saved.purge')}
          onPress={() => {
            purgeTrash(item.id);
            showToast(t('saved.purgeOk'));
          }}
          style={({ pressed }) => [
            styles.trashBtn,
            { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="trash-outline" size={15} color={palette.danger} />
        </Pressable>
      </View>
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
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashCard: {
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  trashTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  trashTitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    flex: 1,
  },
  trashActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trashBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
