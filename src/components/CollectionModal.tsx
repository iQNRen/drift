import React, { useState } from 'react';
import {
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
import { useStore } from '../store';
import { FeedAvatar } from './FeedAvatar';
import { space, noFocusRing } from '../theme';
import type { Collection, Feed } from '../types';

/**
 * 自定义列表（收藏集）管理弹层：
 * - 重命名（点铅笔内联编辑）
 * - 删除（二次确认）
 * - 勾选订阅源加入 / 移出收藏集
 */
export function CollectionModal({
  visible,
  collection,
  feeds,
  onClose,
  onRename,
  onDelete,
  onToggleFeed,
}: {
  visible: boolean;
  collection: Collection | null;
  feeds: Feed[];
  onClose: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onToggleFeed: (collectionId: string, feedId: string) => void;
}) {
  const { palette } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  // 父组件以 key={collection.id} 重挂：每次打开都从这里取最新名称，避免 effect 里 setState
  const [editing, setEditing] = useState(false);
  const [nameText, setNameText] = useState(collection?.name ?? '');

  if (!collection) return null;

  const commitRename = () => {
    const value = nameText.trim();
    if (value && value !== collection.name) onRename(collection.id, value);
    setEditing(false);
  };

  const confirmDelete = () => {
    onDelete(collection.id);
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

          {/* 标题行：名称（可编辑）+ 重命名 + 删除 */}
          <View style={styles.header}>
            {editing ? (
              <TextInput
                value={nameText}
                onChangeText={setNameText}
                autoFocus
                onSubmitEditing={commitRename}
                onBlur={commitRename}
                placeholder={t('feeds.collectionName')}
                placeholderTextColor={palette.textFaint}
                returnKeyType="done"
                style={[styles.nameInput, { color: palette.text }, noFocusRing]}
              />
            ) : (
              <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
                {collection.name}
              </Text>
            )}
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('feeds.renameCollection')}
              onPress={() => setEditing(true)}
              style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="create-outline" size={18} color={palette.textMuted} />
            </Pressable>
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('feeds.deleteCollection')}
              onPress={confirmDelete}
              style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="trash-outline" size={18} color={palette.danger} />
            </Pressable>
          </View>

          <Text style={[styles.hint, { color: palette.textFaint }]}>
            {t('feeds.selectFeedsHint')}
          </Text>

          {/* 订阅源勾选列表 */}
          <ScrollView style={styles.list} bounces={false}>
            {feeds.length === 0 ? (
              <Text style={[styles.empty, { color: palette.textFaint }]}>
                {t('feeds.emptyTitle')}
              </Text>
            ) : (
              feeds.map((feed, index) => {
                const inCollection = collection.feedIds.includes(feed.id);
                return (
                  <View key={feed.id}>
                    {index > 0 ? (
                      <View style={[styles.divider, { backgroundColor: palette.border }]} />
                    ) : null}
                    <Pressable
                      onPress={() => onToggleFeed(collection.id, feed.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: inCollection }}
                      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                    >
                      <FeedAvatar feed={feed} size={30} />
                      <Text
                        numberOfLines={1}
                        style={[styles.rowTitle, { color: palette.text }]}
                      >
                        {feed.title}
                      </Text>
                      <Ionicons
                        name={inCollection ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={inCollection ? palette.accent : palette.textFaint}
                      />
                    </Pressable>
                  </View>
                );
              })
            )}
          </ScrollView>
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
    gap: space.md,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  nameInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
    paddingVertical: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#88888855',
  },
  hint: {
    fontSize: 11,
    lineHeight: 15,
  },
  list: {
    maxHeight: 360,
    marginTop: space.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 11,
  },
  rowTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  empty: {
    paddingVertical: space.lg,
    textAlign: 'center',
    fontSize: 12.5,
  },
});
