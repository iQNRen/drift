import React, { useMemo, useState } from 'react';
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
import { EmptyState } from '../components/EmptyState';
import { FeedAvatar } from '../components/FeedAvatar';
import { PullToRefreshIndicator, usePullToRefresh } from '../components/PullToRefresh';
import { useTabBarHide } from '../lib/useTabBarHide';
import { ScreenHeader } from '../components/ScreenHeader';
import { relativeTime } from '../lib/format';
import { useStore } from '../store';
import { radius, space } from '../theme';
import type { Category, Feed } from '../types';

export function FeedsScreen({
  onAddFeed,
  onTabBarVisibility,
}: {
  onAddFeed: () => void;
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
    addCategory,
    renameCategory,
    removeCategory,
    setFeedCategory,
    showToast,
  } = useStore();
  const insets = useSafeAreaInsets();
  const webPull = usePullToRefresh(refreshAll, refreshing);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [sheet, setSheet] = useState<SheetState | null>(null);

  const stats = useMemo(() => {
    const unread = articles.filter((a) => !a.read).length;
    const starred = articles.filter((a) => a.starred).length;
    return { feeds: feeds.length, unread, starred };
  }, [articles, feeds.length]);

  const catList = useMemo(() => categories ?? [], [categories]);
  const ungrouped = useMemo(() => feeds.filter((f) => !f.categoryId), [feeds]);
  const byCat = useMemo(() => {
    const map = new Map<string, Feed[]>();
    for (const feed of feeds) {
      if (!feed.categoryId) continue;
      const arr = map.get(feed.categoryId) ?? [];
      arr.push(feed);
      map.set(feed.categoryId, arr);
    }
    return map;
  }, [feeds]);

  const unreadOf = (feedId: string) => articles.filter((a) => a.feedId === feedId && !a.read).length;

  const openAddCategory = () => {
    setSheet({
      type: 'prompt',
      title: '新建分类',
      placeholder: '分类名称，例如：科技、新闻',
      submitLabel: '创建',
      onSubmit: (name) => {
        const id = addCategory(name);
        showToast(`已创建分类「${name}」`);
        setCollapsed((prev) => ({ ...prev, [id]: false }));
      },
    });
  };

  const openRenameCategory = (category: Category) => {
    setSheet({
      type: 'prompt',
      title: '重命名分类',
      placeholder: '分类名称',
      initial: category.name,
      submitLabel: '保存',
      onSubmit: (name) => {
        renameCategory(category.id, name);
        showToast(`已重命名为「${name}」`);
      },
    });
  };

  const openMoveFeed = (feed: Feed) => {
    setSheet({
      type: 'options',
      title: '移动到分类',
      subtitle: feed.title,
      options: [
        {
          label: '未分类',
          icon: 'layers-outline',
          current: !feed.categoryId,
          onPress: () => {
            setFeedCategory(feed.id, null);
            showToast(`「${feed.title}」已移到未分类`);
          },
        },
        ...catList.map((category) => ({
          label: category.name,
          icon: 'folder-outline' as const,
          current: feed.categoryId === category.id,
          onPress: () => {
            setFeedCategory(feed.id, category.id);
            showToast(`「${feed.title}」已移到「${category.name}」`);
          },
        })),
        {
          label: '新建分类…',
          icon: 'add-circle-outline',
          onPress: openAddCategory,
        },
        {
          label: '取消订阅',
          icon: 'trash-outline',
          destructive: true,
          onPress: () => {
            removeFeed(feed.id);
            showToast(`已移除「${feed.title}」`);
          },
        },
      ],
    });
  };

  const openCategoryActions = (category: Category) => {
    const count = byCat.get(category.id)?.length ?? 0;
    setSheet({
      type: 'options',
      title: category.name,
      subtitle: `${count} 个订阅源`,
      options: [
        {
          label: '重命名',
          icon: 'create-outline',
          onPress: () => openRenameCategory(category),
        },
        {
          label: '删除分类',
          icon: 'trash-outline',
          destructive: true,
          onPress: () => {
            removeCategory(category.id);
            showToast(`已删除分类「${category.name}」`);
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
    return (
      <Pressable
        onLongPress={() => openMoveFeed(feed)}
        onPress={() => openMoveFeed(feed)}
        delayLongPress={380}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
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
              ? `同步失败 · ${feed.error}`
              : feed.lastFetchedAt
                ? `${relativeTime(feed.lastFetchedAt)}更新 · ${feed.description || feed.siteUrl}`
                : feed.description || feed.siteUrl}
          </Text>
        </View>
        {unread > 0 ? (
          <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '800' }}>{unread}</Text>
        ) : (
          <Ionicons name="checkmark" size={14} color={palette.textFaint} />
        )}
        <Ionicons name="chevron-forward" size={14} color={palette.textFaint} />
      </Pressable>
    );
  };

  const renderCategory = (category: Category) => {
    const groupFeeds = byCat.get(category.id) ?? [];
    const isCollapsed = collapsed[category.id];
    const groupUnread = groupFeeds.reduce((sum, feed) => sum + unreadOf(feed.id), 0);
    return (
      <View key={category.id}>
        <Pressable
          onPress={() => setCollapsed((prev) => ({ ...prev, [category.id]: !prev[category.id] }))}
          onLongPress={() => openCategoryActions(category)}
          delayLongPress={380}
          style={({ pressed }) => [styles.groupHead, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons
            name={isCollapsed ? 'folder-outline' : 'folder-open-outline'}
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
              placeholder="分类名称"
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
        eyebrow="LIBRARY"
        title="订阅源"
        subtitle="点击订阅源可移动分类 · 长按分类可管理"
        right={
          <Pressable
            onPress={() =>
              setSheet({
                type: 'options',
                title: '新建',
                options: [
                  {
                    label: '添加订阅源',
                    icon: 'add-circle-outline',
                    onPress: onAddFeed,
                  },
                  {
                    label: '新建分类',
                    icon: 'folder-open-outline',
                    onPress: openAddCategory,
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
        }
      />

      <View style={[styles.statsCard, { backgroundColor: palette.surface }]}>
        <Stat label="订阅" value={stats.feeds} palette={palette} />
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <Stat label="未读" value={stats.unread} palette={palette} accent />
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <Stat label="收藏" value={stats.starred} palette={palette} />
      </View>

      {feeds.length === 0 ? (
        <EmptyState
          glyph="❏"
          title="还没有订阅源"
          description="添加第一个 RSS 地址，开始你自己的信息流。"
          actionLabel="添加订阅源"
          onAction={onAddFeed}
        />
      ) : (
        <>
          {catList.map((category) => renderCategory(category))}

          <View
            style={[
              styles.ungroupedHead,
              { paddingTop: catList.length > 0 ? space.md : space.xl },
            ]}
          >
            <Ionicons name="layers-outline" size={14} color={palette.textFaint} />
            <Text style={[styles.groupTitle, { color: palette.textMuted }]}>未分类</Text>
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
              所有订阅源都已归档到分类。长按分类可重命名或删除。
            </Text>
          )}
        </>
      )}

      <Text style={[styles.tip, { color: palette.textFaint }]}>
        所有数据都保存在本机，不经过任何服务器。
      </Text>

      <ActionSheet sheet={sheet} onClose={() => setSheet(null)} />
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
});
