import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from '../components/ArticleCard';
import { EmptyState } from '../components/EmptyState';
import { ScreenHeader } from '../components/ScreenHeader';
import { SwipeableRow } from '../components/SwipeableRow';
import { clockTime, greeting } from '../lib/format';
import { useStore } from '../store';
import { radius, space } from '../theme';
import type { Article, Feed, TimelineFilter } from '../types';

const UNCATEGORIZED = '__uncategorized__';

export function TimelineScreen({
  onOpenArticle,
  onAddFeed,
  onOpenAgent,
}: {
  onOpenArticle: (id: string) => void;
  onAddFeed: () => void;
  onOpenAgent: () => void;
}) {
  const {
    articles,
    feeds,
    categories,
    palette,
    refreshing,
    lastRefreshAt,
    refreshAll,
    markAllRead,
    toggleStar,
    toggleRead,
  } = useStore();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listRef = useRef<SectionList<Article>>(null);
  const [showTop, setShowTop] = useState(false);
  const showTopRef = useRef(false);

  const unreadCount = useMemo(() => articles.filter((a) => !a.read).length, [articles]);
  const starredCount = useMemo(() => articles.filter((a) => a.starred).length, [articles]);
  const brokenFeeds = feeds.filter((f) => f.error);
  const feedById = useMemo(() => new Map(feeds.map((f) => [f.id, f])), [feeds]);

  const hasUncategorized = useMemo(() => feeds.some((f) => !f.categoryId), [feeds]);
  const categoryUnread = useMemo(() => {
    const m = new Map<string, number>();
    for (const cat of categories) m.set(cat.id, 0);
    for (const a of articles) {
      if (a.read) continue;
      const cid = feedById.get(a.feedId)?.categoryId;
      if (cid && m.has(cid)) m.set(cid, (m.get(cid) ?? 0) + 1);
    }
    return m;
  }, [articles, categories, feedById]);
  const uncategorizedUnread = useMemo(() => {
    let n = 0;
    for (const a of articles) {
      if (a.read) continue;
      if (!feedById.get(a.feedId)?.categoryId) n += 1;
    }
    return n;
  }, [articles, feedById]);

  const visible = useMemo(() => {
    let list = articles;
    if (filter === 'unread') list = list.filter((a) => !a.read);
    if (filter === 'starred') list = list.filter((a) => a.starred);
    if (categoryFilter) {
      const catIds = new Set(
        feeds
          .filter((f) =>
            categoryFilter === UNCATEGORIZED
              ? !f.categoryId
              : f.categoryId === categoryFilter,
          )
          .map((f) => f.id),
      );
      list = list.filter((a) => catIds.has(a.feedId));
    }
    if (sourceFilter) list = list.filter((a) => a.feedId === sourceFilter);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((a) => {
      const feedTitle = feedById.get(a.feedId)?.title ?? '';
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q) ||
        feedTitle.toLowerCase().includes(q)
      );
    });
  }, [articles, filter, categoryFilter, sourceFilter, query, feedById, feeds]);

  const sections = useMemo(() => {
    const groups: { title: string; data: Article[] }[] = [];
    for (const article of visible) {
      const label = dayGroup(article.publishedAt);
      const last = groups[groups.length - 1];
      if (last && last.title === label) {
        last.data.push(article);
      } else {
        groups.push({ title: label, data: [article] });
      }
    }
    return groups;
  }, [visible]);

  const subtitle = query.trim()
    ? `找到 ${visible.length} 篇匹配的文章`
    : sourceFilter
      ? `${visible.length} 篇 · ${feedById.get(sourceFilter)?.title ?? '订阅源'}`
      : categoryFilter
        ? `${visible.length} 篇 · ${
            categoryFilter === UNCATEGORIZED
              ? '未分类'
              : (categories.find((c) => c.id === categoryFilter)?.name ?? '分类')
          }`
        : unreadCount > 0
          ? `${unreadCount} 篇未读 · ${feeds.length} 个订阅源`
          : `都读完了 · ${feeds.length} 个订阅源`;

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  // 全部标为已读不可恢复，确认一次再执行；web 端用 window.confirm（RN Alert 在 web 上不可靠）
  const confirmMarkAllRead = () => {
    if (unreadCount === 0) return;
    if (Platform.OS === 'web') {
      if (window.confirm(`将 ${unreadCount} 篇未读全部标为已读？`)) markAllRead();
      return;
    }
    Alert.alert('全部标为已读', `将 ${unreadCount} 篇未读文章标为已读，操作无法撤销。`, [
      { text: '取消', style: 'cancel' },
      { text: '标为已读', onPress: () => markAllRead() },
    ]);
  };

  const emptyState = query.trim()
    ? {
        glyph: '◌',
        title: '没有找到文章',
        description: '换个关键词试试。搜索范围是标题、摘要、作者和订阅源名称。',
      }
    : filter === 'starred'
      ? { glyph: '★', title: '还没有收藏', description: '点文章右上角的星标，稍后回来读。' }
      : filter === 'unread'
        ? { glyph: '◌', title: '未读清零了', description: '去订阅源里加几个新源，或者下拉同步一次。' }
        : {
            glyph: '◌',
            title: '这里很安静',
            description: '还没有订阅任何内容，先添加一个 RSS 源。',
          };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > 420;
    if (next !== showTopRef.current) {
      showTopRef.current = next;
      setShowTop(next);
    }
  };

  const scrollToTop = () => {
    const list = listRef.current as unknown as {
      getScrollResponder?: () => {
        scrollTo?: (opts: { y: number; animated?: boolean }) => void;
      } | null;
    } | null;
    const responder = list?.getScrollResponder?.();
    if (responder && typeof responder.scrollTo === 'function') {
      responder.scrollTo({ y: 0, animated: true });
      return;
    }
    if (sections.length > 0) {
      listRef.current?.scrollToLocation({
        sectionIndex: 0,
        itemIndex: 0,
        animated: true,
        viewOffset: 0,
      });
    }
  };

  return (
    <View style={styles.container}>
      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        onScroll={handleScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{
          paddingBottom: 86 + insets.bottom,
          paddingTop: insets.top + space.xs,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshAll}
            tintColor={palette.accent}
            colors={[palette.accent]}
            progressBackgroundColor={palette.surface}
          />
        }
        ListHeaderComponent={
          <View>
            <ScreenHeader
              eyebrow="DRIFT · RSS"
              title={greeting()}
              subtitle={subtitle}
              right={
                <View style={styles.headerActions}>
                  <IconButton
                    icon="mail-unread-outline"
                    activeIcon="mail-unread"
                    active={filter === 'unread'}
                    badge={unreadCount}
                    onPress={() => setFilter(filter === 'unread' ? 'all' : 'unread')}
                  />
                  {unreadCount > 0 ? (
                    <IconButton
                      icon="checkmark-done-outline"
                      label="全部标为已读"
                      onPress={confirmMarkAllRead}
                    />
                  ) : null}
                  <IconButton
                    icon="star-outline"
                    activeIcon="star"
                    active={filter === 'starred'}
                    badge={starredCount}
                    onPress={() => setFilter(filter === 'starred' ? 'all' : 'starred')}
                  />
                  <IconButton
                    icon="search-outline"
                    onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
                    active={searchOpen}
                  />
                  <IconButton icon="sparkles-outline" onPress={onOpenAgent} accent />
                  <IconButton
                    icon="refresh-outline"
                    onPress={refreshAll}
                    loading={refreshing}
                  />
                </View>
              }
            />

            {searchOpen ? (
              <View
                style={[
                  styles.searchRow,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Ionicons name="search-outline" size={15} color={palette.textFaint} />
                <TextInput
                  autoFocus
                  value={query}
                  onChangeText={setQuery}
                  placeholder="搜索标题、摘要、作者或来源"
                  placeholderTextColor={palette.textFaint}
                  style={[styles.searchInput, { color: palette.text }]}
                  returnKeyType="search"
                  autoCorrect={false}
                />
                {query.length > 0 ? (
                  <Pressable hitSlop={8} onPress={() => setQuery('')}>
                    <Ionicons name="close-circle" size={15} color={palette.textFaint} />
                  </Pressable>
                ) : null}
                <Pressable hitSlop={8} onPress={closeSearch}>
                  <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '600' }}>
                    取消
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {feeds.length > 1 || categories.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sourceTabs}
                keyboardShouldPersistTaps="handled"
              >
                <SourceTab
                  label="全部"
                  color={palette.accent}
                  active={!sourceFilter && !categoryFilter}
                  onPress={() => {
                    setSourceFilter(null);
                    setCategoryFilter(null);
                  }}
                />
                {categories.map((cat) => (
                  <CategoryTab
                    key={cat.id}
                    label={cat.name}
                    unread={categoryUnread.get(cat.id) ?? 0}
                    active={categoryFilter === cat.id}
                    onPress={() => {
                      setCategoryFilter(categoryFilter === cat.id ? null : cat.id);
                      setSourceFilter(null);
                    }}
                  />
                ))}
                {hasUncategorized ? (
                  <CategoryTab
                    label="未分类"
                    unread={uncategorizedUnread}
                    active={categoryFilter === UNCATEGORIZED}
                    onPress={() => {
                      setCategoryFilter(
                        categoryFilter === UNCATEGORIZED ? null : UNCATEGORIZED,
                      );
                      setSourceFilter(null);
                    }}
                  />
                ) : null}
                {/* 未分类的订阅源统一收进「未分类」标签，不再单独占用一个 chip */}
                {feeds
                  .filter((feed) => feed.categoryId)
                  .map((feed) => (
                    <SourceTab
                      key={feed.id}
                      label={feed.title}
                      feed={feed}
                      active={sourceFilter === feed.id}
                      onPress={() => {
                        setSourceFilter(sourceFilter === feed.id ? null : feed.id);
                        setCategoryFilter(null);
                      }}
                    />
                  ))}
              </ScrollView>
            ) : null}

            {brokenFeeds.length > 0 ? (
              <View
                style={[
                  styles.notice,
                  { backgroundColor: palette.accentSoft, borderColor: palette.border },
                ]}
              >
                <Text style={{ color: palette.danger, fontSize: 11.5, fontWeight: '600' }}>
                  {brokenFeeds.length} 个源刷新失败
                </Text>
                <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 11 }}>
                  {brokenFeeds[0].title}：{brokenFeeds[0].error}
                </Text>
              </View>
            ) : lastRefreshAt ? (
              <Text style={[styles.updated, { color: palette.textFaint }]}>
                上次同步 {clockTime(lastRefreshAt)}
              </Text>
            ) : null}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <View style={styles.cardWrap}>
            <SwipeableRow
              actions={[
                {
                  key: 'read',
                  icon: item.read ? 'mail-outline' : 'checkmark',
                  label: item.read ? '标未读' : '标已读',
                  color: palette.accent,
                  onPress: () => toggleRead(item.id),
                },
                {
                  key: 'star',
                  icon: item.starred ? 'star-outline' : 'star',
                  label: item.starred ? '取消收藏' : '收藏',
                  color: item.starred ? palette.danger : '#2F6FEB',
                  onPress: () => toggleStar(item.id),
                },
              ]}
            >
              <ArticleCard
                article={item}
                feed={feedById.get(item.feedId)}
                onPress={() => onOpenArticle(item.id)}
                onToggleStar={() => toggleStar(item.id)}
              />
            </SwipeableRow>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListEmptyComponent={
          <EmptyState
            glyph={emptyState.glyph}
            title={emptyState.title}
            description={emptyState.description}
            actionLabel={
              !query.trim() && !sourceFilter && !categoryFilter && filter === 'all'
                ? '添加订阅源'
                : undefined
            }
            onAction={onAddFeed}
          />
        }
      />

      {showTop ? (
        <Pressable
          onPress={scrollToTop}
          style={({ pressed }) => [
            styles.topButton,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              bottom: 78 + Math.max(insets.bottom, 6),
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-up" size={17} color={palette.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

function IconButton({
  icon,
  activeIcon,
  onPress,
  active,
  accent,
  loading,
  badge,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  active?: boolean;
  accent?: boolean;
  loading?: boolean;
  badge?: number;
  label?: string;
}) {
  const { palette } = useStore();
  const isActive = active || accent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: isActive ? palette.accentSoft : palette.surface,
          borderColor: isActive ? palette.accent : palette.border,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.accent} />
      ) : (
        <Ionicons
          name={active && activeIcon ? activeIcon : icon}
          size={16}
          color={isActive ? palette.accent : palette.text}
        />
      )}
      {typeof badge === 'number' && badge > 0 ? (
        <View
          style={[
            styles.iconBadge,
            { backgroundColor: palette.accent, borderColor: palette.bg },
          ]}
        >
          <Text style={[styles.iconBadgeText, { color: palette.accentText }]}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function SourceTab({
  label,
  feed,
  color,
  active,
  onPress,
}: {
  label: string;
  feed?: Feed;
  color?: string;
  active: boolean;
  onPress: () => void;
}) {
  const { palette } = useStore();
  const dotColor = color ?? feed?.color ?? palette.textMuted;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.sourceTab, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.sourceTabInner}>
        <View style={[styles.sourceDot, { backgroundColor: dotColor }]} />
        <Text
          numberOfLines={1}
          style={{
            color: active ? palette.text : palette.textMuted,
            fontSize: 12.5,
            fontWeight: active ? '700' : '500',
            maxWidth: 118,
          }}
        >
          {label}
        </Text>
      </View>
      <View
        style={[
          styles.sourceUnderline,
          { backgroundColor: active ? palette.accent : 'transparent' },
        ]}
      />
    </Pressable>
  );
}

function CategoryTab({
  label,
  unread,
  active,
  onPress,
}: {
  label: string;
  unread: number;
  active: boolean;
  onPress: () => void;
}) {
  const { palette } = useStore();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.sourceTab, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.sourceTabInner}>
        <Ionicons
          name={active ? 'folder-open' : 'folder-outline'}
          size={13}
          color={active ? palette.accent : palette.textMuted}
        />
        <Text
          numberOfLines={1}
          style={{
            color: active ? palette.text : palette.textMuted,
            fontSize: 12.5,
            fontWeight: active ? '700' : '500',
            maxWidth: 110,
          }}
        >
          {label}
        </Text>
        {unread > 0 ? (
          <View style={[styles.catBadge, { backgroundColor: palette.accent }]}>
            <Text style={[styles.catBadgeText, { color: palette.accentText }]}>
              {unread > 99 ? '99+' : unread}
            </Text>
          </View>
        ) : null}
      </View>
      <View
        style={[
          styles.sourceUnderline,
          { backgroundColor: active ? palette.accent : 'transparent' },
        ]}
      />
    </Pressable>
  );
}

function dayGroup(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const that = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((today - that) / 86400000);
  if (diff <= 0) return '今天';
  if (diff === 1) return '昨天';
  if (diff < 7) return `${diff} 天前`;
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    position: 'absolute',
    right: -4,
    top: -5,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 2,
  },
  iconBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.xl,
    marginTop: space.lg,
    paddingHorizontal: space.md,
    height: 42,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  sourceTabs: {
    flexDirection: 'row',
    gap: 18,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
  },
  sourceTab: {
    paddingBottom: 7,
  },
  sourceTabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sourceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  catBadge: {
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  catBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  sourceUnderline: {
    height: 2,
    borderRadius: 1,
    marginTop: 6,
  },
  notice: {
    marginHorizontal: space.xl,
    marginTop: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  updated: {
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    fontSize: 10.5,
  },
  sectionTitle: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.sm,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  cardWrap: {
    paddingHorizontal: space.xl,
  },
  topButton: {
    position: 'absolute',
    right: 18,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});