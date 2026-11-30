import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionSheet, type SheetState } from '../components/ActionSheet';
import { CollectionModal } from '../components/CollectionModal';
import { EmptyState } from '../components/EmptyState';
import { FeedAvatar } from '../components/FeedAvatar';
import { FeedEditModal } from '../components/FeedEditModal';
import { PullToRefreshIndicator, usePullToRefresh } from '../components/PullToRefresh';
import { useTabBarHide } from '../lib/useTabBarHide';
import { ScreenHeader } from '../components/ScreenHeader';
import { relativeTime } from '../lib/format';
import { categoryIconWith, CATEGORY_ICON_CHOICES } from '../lib/categoryIcon';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space } from '../theme';
import type { Category, CategoryGroup, Feed } from '../types';

export function FeedsScreen({
  onAddFeed,
  onOpenFeed,
  onOpenCollection,
  onTabBarVisibility,
}: {
  onAddFeed: () => void;
  onOpenFeed?: (feedId: string) => void;
  onOpenCollection?: (collectionId: string) => void;
  onTabBarVisibility?: (hidden: boolean) => void;
}) {
  const {
    feeds,
    articles,
    categories,
    palette,
    refreshing,
    refreshAll,
    removeFeed,
    updateFeed,
    addCategory,
    renameCategory,
    removeCategory,
    moveCategory,
    setFeedCategory,
    setFeedsCategory,
    setFeedPinned,
    categoryGroups,
    addCategoryGroup,
    renameCategoryGroup,
    removeCategoryGroup,
    setCategoryGroup,
    collections,
    addCollection,
    renameCollection,
    removeCollection,
    toggleFeedInCollection,
    addFeedsToCollection,
    showToast,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const webPull = usePullToRefresh(refreshAll, refreshing);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [groupCollapsed, setGroupCollapsed] = useState<Record<string, boolean>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [sortKey, setSortKey] = useState<'added' | 'name' | 'updated' | 'unread'>('added');
  const [collectionModalId, setCollectionModalId] = useState<string | null>(null);
  const [editingFeedId, setEditingFeedId] = useState<string | null>(null);
  // 批量整理选择模式：多选订阅源后一次性移动分类 / 加入收藏集
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const enterBatch = () => {
    setSelecting(true);
    setSelectedIds(new Set());
  };
  const exitBatch = () => {
    setSelecting(false);
    setSelectedIds(new Set());
  };
  const toggleSelect = (feedId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(feedId)) next.delete(feedId);
      else next.add(feedId);
      return next;
    });
  };
  const toggleSelectAll = () => {
    setSelectedIds((prev) => (prev.size === feeds.length ? new Set() : new Set(feeds.map((f) => f.id))));
  };
  const applyBatchCategory = (categoryId: string | null) => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    const catName = categoryId
      ? (catList.find((c) => c.id === categoryId)?.name ?? '')
      : t('feeds.uncategorized');
    setFeedsCategory(ids, categoryId);
    showToast(t('feeds.batchMoved', { n: ids.length, cat: catName }));
    exitBatch();
  };
  const openBatchMoveCategory = () => {
    if (selectedIds.size === 0) return;
    setSheet({
      type: 'options',
      title: t('feeds.batchMoveCategory'),
      subtitle: t('feeds.batchSelected', { n: selectedIds.size }),
      options: [
        {
          label: t('feeds.uncategorized'),
          icon: 'layers-outline',
          onPress: () => applyBatchCategory(null),
        },
        ...catList.map((category) => ({
          label: category.name,
          icon: categoryIconWith(category.name, category.icon).icon,
          onPress: () => applyBatchCategory(category.id),
        })),
        {
          label: t('feeds.newCategoryEllipsis'),
          icon: 'add-circle-outline',
          onPress: openAddCategory,
        },
      ],
    });
  };
  const openBatchAddCollection = () => {
    if (selectedIds.size === 0) return;
    setSheet({
      type: 'options',
      title: t('feeds.batchAddCollection'),
      subtitle: t('feeds.batchSelected', { n: selectedIds.size }),
      options: [
        ...(collections ?? []).map((collection) => ({
          label: collection.name,
          icon: 'albums-outline' as const,
          onPress: () => {
            addFeedsToCollection(collection.id, [...selectedIds]);
            showToast(t('feeds.batchAdded', { n: selectedIds.size, col: collection.name }));
            exitBatch();
          },
        })),
        {
          label: t('feeds.newCollection'),
          icon: 'add-circle-outline',
          onPress: () => openAddCollection(),
        },
      ],
    });
  };

  const unreadOf = useCallback(
    (feedId: string) => articles.filter((a) => a.feedId === feedId && !a.read).length,
    [articles]
  );

  // 排序：置顶优先，再按 sortKey 排（名称升序 / 最近更新降序 / 未读降序 / 加入顺序倒序）
  const sortFeeds = useCallback(
    (list: Feed[]): Feed[] =>
      [...list].sort((a, b) => {
        const pin = Number(b.pinned ?? false) - Number(a.pinned ?? false);
        if (pin !== 0) return pin;
        switch (sortKey) {
          case 'name':
            return a.title.localeCompare(b.title);
          case 'updated':
            return (b.lastFetchedAt ?? 0) - (a.lastFetchedAt ?? 0);
          case 'unread':
            return unreadOf(b.id) - unreadOf(a.id);
          case 'added':
          default:
            return b.addedAt - a.addedAt;
        }
      }),
    [sortKey, unreadOf]
  );

  const stats = useMemo(() => {
    const unread = articles.filter((a) => !a.read).length;
    const starred = articles.filter((a) => a.starred).length;
    return { feeds: feeds.length, unread, starred };
  }, [articles, feeds.length]);

  // 收藏集内源数计数用（过滤已不存在的源 id）
  const feedIdSet = useMemo(() => new Set(feeds.map((f) => f.id)), [feeds]);
  const collectionList = useMemo(() => collections ?? [], [collections]);

  // 分类/分组派生：数据量小且每次渲染重算很廉价，直接普通 const，
  // 避免 React Compiler 对 store 派生值 useMemo 的保留告警。
  const catList = categories ?? [];
  const groupList = categoryGroups ?? [];
  // 未分组分类（平铺渲染）
  const ungroupedCats = catList.filter((c) => !c.groupId);
  // 分组 → 组内分类
  const catsByGroup = new Map<string, Category[]>();
  for (const c of catList) {
    if (!c.groupId) continue;
    const arr = catsByGroup.get(c.groupId) ?? [];
    arr.push(c);
    catsByGroup.set(c.groupId, arr);
  }
  const ungrouped = useMemo(() => sortFeeds(feeds.filter((f) => !f.categoryId)), [feeds, sortFeeds]);
  const byCat = useMemo(() => {
    const map = new Map<string, Feed[]>();
    for (const feed of sortFeeds(feeds)) {
      if (!feed.categoryId) continue;
      const arr = map.get(feed.categoryId) ?? [];
      arr.push(feed);
      map.set(feed.categoryId, arr);
    }
    return map;
  }, [feeds, sortFeeds]);

  const openAddCategory = (groupId?: string | null) => {
    setSheet({
      type: 'prompt',
      title: t('feeds.newCategory'),
      placeholder: t('feeds.categoryNamePlaceholder'),
      submitLabel: t('feeds.create'),
      iconOptions: CATEGORY_ICON_CHOICES,
      onSubmit: (name, icon) => {
        const id = addCategory(name, icon);
        // 若从分组内发起新建，直接把新分类归入该组
        if (groupId) setCategoryGroup(id, groupId);
        showToast(t('feeds.categoryCreated', { name }));
        setCollapsed((prev) => ({ ...prev, [id]: false }));
        // 批量整理模式下：新建的分类直接把选中的源一次性归入
        if (selecting && selectedIds.size > 0) {
          setFeedsCategory([...selectedIds], id);
          showToast(t('feeds.batchMoved', { n: selectedIds.size, cat: name.trim() }));
          exitBatch();
        }
      },
    });
  };

  // 新建收藏集：命名后创建；若指定 feedIdToAdd 则把该源直接加入
  const openAddCollection = (feedIdToAdd?: string) => {
    setSheet({
      type: 'prompt',
      title: t('feeds.newCollection'),
      placeholder: t('feeds.collectionNamePlaceholder'),
      submitLabel: t('feeds.create'),
      onSubmit: (name) => {
        const id = addCollection(name);
        if (!id) return;
        if (feedIdToAdd) toggleFeedInCollection(id, feedIdToAdd);
        // 批量整理模式下：新建的收藏集直接把选中的源一次性加入
        if (selecting && selectedIds.size > 0) {
          addFeedsToCollection(id, [...selectedIds]);
          showToast(t('feeds.batchAdded', { n: selectedIds.size, col: name.trim() }));
          exitBatch();
        } else {
          showToast(t('feeds.collectionCreated', { name: name.trim() }));
        }
      },
    });
  };

  const openRenameCategory = (category: Category) => {
    setSheet({
      type: 'prompt',
      title: t('feeds.renameCategory'),
      placeholder: t('feeds.categoryName'),
      initial: category.name,
      submitLabel: t('common.save'),
      onSubmit: (name) => {
        renameCategory(category.id, name);
        showToast(t('feeds.categoryRenamed', { name }));
      },
    });
  };

  const openNewGroup = () => {
    setSheet({
      type: 'prompt',
      title: t('feeds.newGroup'),
      placeholder: t('feeds.groupName'),
      submitLabel: t('feeds.create'),
      onSubmit: (name) => {
        const id = addCategoryGroup(name);
        if (!id) return;
        showToast(t('feeds.groupCreated', { name: name.trim() }));
      },
    });
  };

  const openRenameGroup = (group: CategoryGroup) => {
    setSheet({
      type: 'prompt',
      title: t('feeds.renameGroup'),
      placeholder: t('feeds.groupName'),
      initial: group.name,
      submitLabel: t('common.save'),
      onSubmit: (name) => {
        renameCategoryGroup(group.id, name);
        showToast(t('feeds.groupRenamed', { name: name.trim() }));
      },
    });
  };

  const openGroupActions = (group: CategoryGroup) => {
    const count = (catsByGroup.get(group.id) ?? []).length;
    setSheet({
      type: 'options',
      title: group.name,
      subtitle: t('feeds.groupCount', { n: count }),
      options: [
        {
          label: t('feeds.renameGroup'),
          icon: 'create-outline',
          onPress: () => openRenameGroup(group),
        },
        {
          label: t('feeds.newCategory'),
          icon: 'folder-open-outline',
          onPress: () => openAddCategory(group.id),
        },
        {
          label: t('feeds.deleteGroup'),
          icon: 'trash-outline',
          destructive: true,
          onPress: () => {
            removeCategoryGroup(group.id);
            showToast(t('feeds.groupDeleted'));
          },
        },
      ],
    });
  };

  const openMoveCategoryToGroup = (category: Category) => {
    setSheet({
      type: 'options',
      title: t('feeds.moveToGroup'),
      subtitle: category.name,
      options: [
        ...groupList.map((group) => ({
          label: group.name,
          icon: 'folder-outline' as const,
          current: category.groupId === group.id,
          onPress: () => {
            setCategoryGroup(category.id, group.id);
            showToast(t('feeds.movedToGroup', { name: group.name }));
          },
        })),
        {
          label: t('feeds.uncategorized'),
          icon: 'layers-outline',
          current: !category.groupId,
          onPress: () => {
            setCategoryGroup(category.id, null);
            showToast(t('feeds.movedToGroup', { name: t('feeds.uncategorized') }));
          },
        },
        {
          label: t('feeds.newGroup'),
          icon: 'add-circle-outline',
          onPress: openNewGroup,
        },
      ],
    });
  };

  const openRenameFeed = (feed: Feed) => {
    setEditingFeedId(feed.id);
  };

  const openMoveFeed = (feed: Feed) => {
    setSheet({
      type: 'options',
      title: t('feeds.moveCategory'),
      subtitle: feed.title,
      options: [
        {
          label: feed.pinned ? t('feeds.unpin') : t('feeds.pin'),
          icon: feed.pinned ? 'pin' : 'pin-outline',
          current: !!feed.pinned,
          onPress: () => {
            const next = !feed.pinned;
            setFeedPinned(feed.id, next);
            showToast(next ? t('feeds.pinned') : t('feeds.unpin'));
          },
        },
        {
          label: t('feeds.editFeed'),
          icon: 'create-outline',
          onPress: () => openRenameFeed(feed),
        },
        {
          label: t('feeds.uncategorized'),
          icon: 'layers-outline',
          current: !feed.categoryId,
          onPress: () => {
            setFeedCategory(feed.id, null);
            showToast(t('feeds.movedToUncategorized', { name: feed.title }));
          },
        },
        ...catList.map((category) => ({
          label: category.name,
          icon: categoryIconWith(category.name, category.icon).icon,
          current: feed.categoryId === category.id,
          onPress: () => {
            setFeedCategory(feed.id, category.id);
            showToast(t('feeds.movedToCategory', { name: feed.title, cat: category.name }));
          },
        })),
        {
          label: t('feeds.newCategoryEllipsis'),
          icon: 'add-circle-outline',
          onPress: openAddCategory,
        },
        ...(collections ?? []).map((collection) => ({
          label: collection.name,
          icon: 'albums-outline' as const,
          current: collection.feedIds.includes(feed.id),
          onPress: () => {
            const next = !collection.feedIds.includes(feed.id);
            toggleFeedInCollection(collection.id, feed.id);
            showToast(
              next
                ? t('feeds.collectionAdded', { name: collection.name })
                : t('feeds.collectionRemoved', { name: collection.name })
            );
          },
        })),
        {
          label: t('feeds.newCollection'),
          icon: 'add-circle-outline',
          onPress: () => openAddCollection(feed.id),
        },
        {
          label: t('feeds.unsubscribe'),
          icon: 'trash-outline',
          destructive: true,
          onPress: () => {
            removeFeed(feed.id);
            showToast(t('feeds.feedRemoved', { name: feed.title }));
          },
        },
      ],
    });
  };

  const openCategoryActions = (category: Category) => {
    const count = byCat.get(category.id)?.length ?? 0;
    const catIdx = catList.findIndex((c) => c.id === category.id);
    setSheet({
      type: 'options',
      title: category.name,
      subtitle: t('feeds.countFeeds', { n: count }),
      options: [
        {
          label: t('feeds.moveUp'),
          icon: 'chevron-up',
          disabled: catIdx <= 0,
          onPress: () => moveCategory(category.id, -1),
        },
        {
          label: t('feeds.moveDown'),
          icon: 'chevron-down',
          disabled: catIdx >= catList.length - 1,
          onPress: () => moveCategory(category.id, 1),
        },
        {
          label: t('feeds.renameCategory'),
          icon: 'create-outline',
          onPress: () => openRenameCategory(category),
        },
        {
          label: t('feeds.moveToGroup'),
          icon: 'folder-outline',
          onPress: () => openMoveCategoryToGroup(category),
        },
        {
          label: t('feeds.deleteCategory'),
          icon: 'trash-outline',
          destructive: true,
          onPress: () => {
            removeCategory(category.id);
            showToast(t('feeds.categoryDeleted', { name: category.name }));
          },
        },
      ],
    });
  };

  const commitRename = () => {
    if (renamingId && renameText.trim()) renameCategory(renamingId, renameText.trim());
    setRenamingId(null);
    setRenameText('');
  };

  const renderFeedRow = (feed: Feed) => {
    const unread = unreadOf(feed.id);
    const isSelected = selecting && selectedIds.has(feed.id);
    return (
      <Pressable
        onLongPress={() => (selecting ? toggleSelect(feed.id) : openMoveFeed(feed))}
        onPress={() => (selecting ? toggleSelect(feed.id) : onOpenFeed?.(feed.id))}
        delayLongPress={380}
        style={({ pressed }) => [
          styles.row,
          {
            opacity: pressed ? 0.7 : 1,
            backgroundColor: isSelected ? palette.surfaceAlt : 'transparent',
          },
        ]}
      >
        {selecting ? (
          <Ionicons
            name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
            size={20}
            color={isSelected ? palette.accent : palette.textFaint}
          />
        ) : null}
        <FeedAvatar feed={feed} size={34} />
        <View style={styles.rowText}>
          <Text numberOfLines={1} style={[styles.rowTitle, { color: palette.text }]}>
            {feed.title}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              color: feed.error ? palette.danger : palette.textMuted,
              fontSize: 11.5,
            }}
          >
            {feed.error
              ? t('feeds.syncFailed', { msg: feed.error })
              : feed.lastFetchedAt
                ? t('feeds.updatedAgo', {
                    time: relativeTime(feed.lastFetchedAt),
                    rest: feed.description || feed.siteUrl,
                  })
                : feed.description || feed.siteUrl}
          </Text>
        </View>
        {unread > 0 ? (
          <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '800' }}>{unread}</Text>
        ) : (
          <Ionicons name="checkmark" size={14} color={palette.textFaint} />
        )}
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={feed.pinned ? t('feeds.unpin') : t('feeds.pin')}
          onPress={() => {
            const next = !feed.pinned;
            setFeedPinned(feed.id, next);
            showToast(next ? t('feeds.pinned') : t('feeds.unpin'));
          }}
          style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons
            name={feed.pinned ? 'pin' : 'pin-outline'}
            size={13}
            color={feed.pinned ? palette.accent : palette.textFaint}
          />
        </Pressable>
        <Ionicons name="chevron-forward" size={14} color={palette.textFaint} />
      </Pressable>
    );
  };

  const renderCategory = (category: Category) => {
    const groupFeeds = byCat.get(category.id) ?? [];
    const isCollapsed = collapsed[category.id];
    const groupUnread = groupFeeds.reduce((sum, feed) => sum + unreadOf(feed.id), 0);
    const { icon, activeIcon } = categoryIconWith(category.name, category.icon);
    return (
      <View key={category.id}>
        <Pressable
          onPress={() => setCollapsed((prev) => ({ ...prev, [category.id]: !prev[category.id] }))}
          onLongPress={() => openCategoryActions(category)}
          delayLongPress={380}
          style={({ pressed }) => [styles.groupHead, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons
            name={isCollapsed ? icon : activeIcon}
            size={15}
            color={palette.textMuted}
          />
          <Text style={[styles.groupTitle, { color: palette.text }]} numberOfLines={1}>
            {category.name}
          </Text>
          {groupUnread > 0 ? (
            <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '800' }}>
              {groupUnread}
            </Text>
          ) : (
            <Text style={{ color: palette.textFaint, fontSize: 11.5 }}>{groupFeeds.length}</Text>
          )}
          <Ionicons
            name={isCollapsed ? 'chevron-down' : 'chevron-up'}
            size={14}
            color={palette.textFaint}
          />
        </Pressable>

        {renamingId === category.id ? (
          <View style={[styles.renameRow, { backgroundColor: palette.surfaceAlt }]}>
            <TextInput
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              onSubmitEditing={commitRename}
              style={[styles.renameInput, { color: palette.text }]}
              placeholder={t('feeds.categoryName')}
              placeholderTextColor={palette.textFaint}
              returnKeyType="done"
            />
            <Pressable hitSlop={8} onPress={commitRename}>
              <Ionicons name="checkmark-circle" size={20} color={palette.accent} />
            </Pressable>
          </View>
        ) : null}

        {!isCollapsed ? (
          <View style={[styles.list, { backgroundColor: palette.surface }]}>
            {groupFeeds.map((feed, index) => (
              <View key={feed.id}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: palette.border }]} />
                ) : null}
                {renderFeedRow(feed)}
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  // 分组（大类）渲染：组头（名称/分类数/未读）+ 折叠的组内分类
  const renderGroup = (group: CategoryGroup) => {
    const groupCats = catsByGroup.get(group.id) ?? [];
    const isCollapsed = groupCollapsed[group.id];
    const groupUnread = groupCats.reduce(
      (sum, c) => sum + (byCat.get(c.id) ?? []).reduce((s, f) => s + unreadOf(f.id), 0),
      0
    );
    return (
      <View key={group.id}>
        <Pressable
          onPress={() =>
            setGroupCollapsed((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
          }
          onLongPress={() => openGroupActions(group)}
          delayLongPress={380}
          style={({ pressed }) => [styles.groupHead, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name={isCollapsed ? 'folder-outline' : 'folder'} size={15} color={palette.textMuted} />
          <Text style={[styles.groupTitle, { color: palette.text }]} numberOfLines={1}>
            {group.name}
          </Text>
          <Text style={{ color: palette.textFaint, fontSize: 11.5 }}>
            {t('feeds.groupCount', { n: groupCats.length })}
          </Text>
          {groupUnread > 0 ? (
            <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '800' }}>
              {groupUnread}
            </Text>
          ) : null}
          <Ionicons
            name={isCollapsed ? 'chevron-down' : 'chevron-up'}
            size={14}
            color={palette.textFaint}
          />
        </Pressable>
        {!isCollapsed ? groupCats.map((category) => renderCategory(category)) : null}
      </View>
    );
  };

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: insets.top + space.xs,
        paddingBottom: 86 + insets.bottom,
      }}
      {...webPull.scrollProps}
      onScroll={(event) => {
        webPull.scrollProps.onScroll(event);
        handleTabBarHide(event);
      }}
      scrollEventThrottle={24}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshAll}
          tintColor={palette.accent}
          colors={[palette.accent]}
          progressBackgroundColor={palette.surface}
        />
      }
    >
      <PullToRefreshIndicator pull={webPull.pull} refreshing={refreshing} />
      <ScreenHeader
        eyebrow={t('feeds.eyebrow')}
        title={t('feeds.title')}
        subtitle={t('feeds.subtitle')}
        right={
          <View style={styles.headerActions}>
            <Pressable
              onPress={selecting ? exitBatch : enterBatch}
              accessibilityRole="button"
              accessibilityLabel={t('feeds.batchTitle')}
              style={({ pressed }) => [
                styles.addButton,
                {
                  backgroundColor: selecting ? palette.surface : palette.accentSoft,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons
                name={selecting ? 'close' : 'checkbox-outline'}
                size={19}
                color={selecting ? palette.text : palette.accent}
              />
            </Pressable>
            <Pressable
              onPress={() =>
                setSheet({
                  type: 'options',
                  title: t('feeds.newTitle'),
                  options: [
                    {
                      label: t('feeds.addFeed'),
                      icon: 'add-circle-outline',
                      onPress: onAddFeed,
                    },
                    {
                      label: t('feeds.newCategory'),
                      icon: 'folder-open-outline',
                      onPress: openAddCategory,
                    },
                    {
                      label: t('feeds.newGroup'),
                      icon: 'albums-outline',
                      onPress: openNewGroup,
                    },
                  ],
                })
              }
              style={({ pressed }) => [
                styles.addButton,
                { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Ionicons name="add" size={21} color={palette.accentText} />
            </Pressable>
          </View>
        }
      />

      {/* 批量整理操作栏：选择模式下显示 */}
      {selecting ? (
        <View style={[styles.batchBar, { backgroundColor: palette.accentSoft }]}>
          <Text style={[styles.batchCount, { color: palette.accent }]}>
            {t('feeds.batchSelected', { n: selectedIds.size })}
          </Text>
          <Pressable
            onPress={toggleSelectAll}
            hitSlop={6}
            style={({ pressed }) => [styles.batchBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="checkmark-done-outline" size={14} color={palette.accent} />
            <Text style={[styles.batchBtnText, { color: palette.accent }]}>
              {t('feeds.batchSelectAll')}
            </Text>
          </Pressable>
          <Pressable
            onPress={openBatchMoveCategory}
            disabled={selectedIds.size === 0}
            hitSlop={6}
            style={({ pressed }) => [
              styles.batchBtn,
              { opacity: selectedIds.size === 0 ? 0.4 : pressed ? 0.6 : 1 },
            ]}
          >
            <Ionicons name="folder-open-outline" size={14} color={palette.accent} />
            <Text style={[styles.batchBtnText, { color: palette.accent }]}>
              {t('feeds.batchMoveCategory')}
            </Text>
          </Pressable>
          <Pressable
            onPress={openBatchAddCollection}
            disabled={selectedIds.size === 0}
            hitSlop={6}
            style={({ pressed }) => [
              styles.batchBtn,
              { opacity: selectedIds.size === 0 ? 0.4 : pressed ? 0.6 : 1 },
            ]}
          >
            <Ionicons name="albums-outline" size={14} color={palette.accent} />
            <Text style={[styles.batchBtnText, { color: palette.accent }]}>
              {t('feeds.batchAddCollection')}
            </Text>
          </Pressable>
          <Pressable
            onPress={exitBatch}
            hitSlop={6}
            style={({ pressed }) => [styles.batchBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="close-outline" size={14} color={palette.textMuted} />
            <Text style={[styles.batchBtnText, { color: palette.textMuted }]}>
              {t('feeds.batchCancel')}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.statsCard, { backgroundColor: palette.surface }]}>
        <Stat label={t('feeds.statFeeds')} value={stats.feeds} palette={palette} />
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <Stat label={t('feeds.statUnread')} value={stats.unread} palette={palette} accent />
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <Stat label={t('feeds.statStarred')} value={stats.starred} palette={palette} />
      </View>

      {/* 排序控件：置顶优先 + 排序方式 */}
      <View style={styles.sortRow}>
        <Ionicons name="swap-vertical" size={13} color={palette.textFaint} />
        {(
          [
            ['added', t('feeds.sortAdded')],
            ['name', t('feeds.sortName')],
            ['updated', t('feeds.sortUpdated')],
            ['unread', t('feeds.sortUnread')],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setSortKey(key)}
            style={({ pressed }) => [
              styles.sortChip,
              {
                backgroundColor: sortKey === key ? palette.accentSoft : palette.surface,
                borderColor: sortKey === key ? palette.accent : palette.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text
              style={{
                color: sortKey === key ? palette.accent : palette.textMuted,
                fontSize: 11,
                fontWeight: sortKey === key ? '700' : '500',
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* 自定义列表（收藏集）：横向 chips，点击进入时间线过滤，长按管理 */}
      <View style={styles.collectionSection}>
        <View style={styles.collectionHead}>
          <Ionicons name="albums-outline" size={13} color={palette.textFaint} />
          <Text style={[styles.collectionHeadTitle, { color: palette.textMuted }]}>
            {t('feeds.collections')}
          </Text>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('feeds.newCollection')}
            onPress={() => openAddCollection()}
            style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="add" size={18} color={palette.accent} />
          </Pressable>
        </View>
        {collectionList.length === 0 ? (
          <Text style={[styles.collectionEmpty, { color: palette.textFaint }]}>
            {t('feeds.collectionEmpty')}
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.collectionChips}
          >
            {collectionList.map((collection) => {
              const count = collection.feedIds.filter((fid) => feedIdSet.has(fid)).length;
              return (
                <Pressable
                  key={collection.id}
                  onPress={() => onOpenCollection?.(collection.id)}
                  onLongPress={() => setCollectionModalId(collection.id)}
                  delayLongPress={380}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.collectionChip,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Ionicons name="albums-outline" size={13} color={palette.accent} />
                  <Text numberOfLines={1} style={[styles.collectionChipText, { color: palette.text }]}>
                    {collection.name}
                  </Text>
                  <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
                    {t('feeds.collectionFeedCount', { n: count })}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {feeds.length === 0 ? (
        <EmptyState
          glyph="❏"
          title={t('feeds.emptyTitle')}
          description={t('feeds.emptyDesc')}
          actionLabel={t('feeds.addFeed')}
          onAction={onAddFeed}
        />
      ) : (
        <>
          {groupList.map((group) => renderGroup(group))}
          {ungroupedCats.map((category) => renderCategory(category))}

          <View
            style={[
              styles.ungroupedHead,
              {
                paddingTop:
                  groupList.length > 0 || ungroupedCats.length > 0 ? space.md : space.xl,
              },
            ]}
          >
            <Ionicons name="layers-outline" size={14} color={palette.textFaint} />
            <Text style={[styles.groupTitle, { color: palette.textMuted }]}>
              {t('feeds.uncategorized')}
            </Text>
            <Text style={{ color: palette.textFaint, fontSize: 11.5 }}>{ungrouped.length}</Text>
          </View>

          {ungrouped.length > 0 ? (
            <View style={[styles.list, { backgroundColor: palette.surface }]}>
              {ungrouped.map((feed, index) => (
                <View key={feed.id}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: palette.border }]} />
                  ) : null}
                  {renderFeedRow(feed)}
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.tip, { color: palette.textFaint }]}>
              {t('feeds.allArchived')}
            </Text>
          )}
        </>
      )}

      <Text style={[styles.tip, { color: palette.textFaint }]}>
        {t('feeds.localOnly')}
      </Text>

      <ActionSheet sheet={sheet} onClose={() => setSheet(null)} />
      <CollectionModal
        key={collectionModalId ?? 'none'}
        visible={!!collectionModalId}
        collection={collectionList.find((c) => c.id === collectionModalId) ?? null}
        feeds={feeds}
        onClose={() => setCollectionModalId(null)}
        onRename={(id, name) => {
          renameCollection(id, name);
          showToast(t('feeds.collectionRenamed', { name }));
        }}
        onDelete={(id) => {
          const name = collectionList.find((c) => c.id === id)?.name ?? '';
          removeCollection(id);
          showToast(t('feeds.collectionDeleted', { name }));
        }}
        onToggleFeed={toggleFeedInCollection}
      />
      <FeedEditModal
        key={editingFeedId ?? 'none'}
        visible={!!editingFeedId}
        feed={feeds.find((f) => f.id === editingFeedId) ?? null}
        onClose={() => setEditingFeedId(null)}
        onSave={(id, patch) => {
          updateFeed(id, patch);
          showToast(t('feeds.feedEdited'));
        }}
      />
    </ScrollView>
  );
}

function Stat({
  label,
  value,
  palette,
  accent,
}: {
  label: string;
  value: number;
  palette: ReturnType<typeof useStore>['palette'];
  accent?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: accent ? palette.accent : palette.text }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: palette.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  batchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginHorizontal: space.xl,
    marginTop: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
  },
  batchCount: {
    fontSize: 12,
    fontWeight: '800',
    marginRight: 2,
  },
  batchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  batchBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  addButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: space.xl,
    marginTop: space.lg,
    borderRadius: radius.lg,
    paddingVertical: space.md + 2,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  statValue: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    marginVertical: space.sm,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginHorizontal: space.xl,
    marginTop: space.md,
  },
  sortChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.sm,
  },
  ungroupedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: space.xl,
    paddingBottom: space.sm,
  },
  groupTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.xl,
    marginBottom: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  renameInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 8,
  },
  list: {
    marginHorizontal: space.xl,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 58,
  },
  tip: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    fontSize: 10.5,
    lineHeight: 16,
  },
  collectionSection: {
    marginTop: space.lg,
  },
  collectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.xl,
    marginBottom: space.sm,
  },
  collectionHeadTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  collectionEmpty: {
    paddingHorizontal: space.xl,
    fontSize: 11.5,
    lineHeight: 17,
  },
  collectionChips: {
    paddingHorizontal: space.xl,
    gap: 8,
  },
  collectionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  collectionChipText: {
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 120,
  },
});
