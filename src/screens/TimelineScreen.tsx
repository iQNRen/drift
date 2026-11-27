import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from '../components/ArticleCard';
import { EmptyState } from '../components/EmptyState';
import { PullToRefreshIndicator, usePullToRefresh } from '../components/PullToRefresh';
import { ScreenHeader } from '../components/ScreenHeader';
import { SwipeableRow } from '../components/SwipeableRow';
import { clockTime, greeting } from '../lib/format';
import { categoryIconWith } from '../lib/categoryIcon';
import { t as tModule, useI18n } from '../lib/i18n';
import { Tip } from '../components/Tip';
import { useTabBarHide } from '../lib/useTabBarHide';
import { useShortcut } from '../lib/shortcuts';
import { useStore } from '../store';
import { noFocusRing, radius, space } from '../theme';
import type { Article, TimelineFilter } from '../types';

const UNCATEGORIZED = '__uncategorized__';

// 懒加载：每批渲染的文章数，下滑到底再补一批
const RENDER_CHUNK = 20;

export function TimelineScreen({
  onOpenArticle,
  onAddFeed,
  onOpenAgent,
  onOpenDaily,
  onTabBarVisibility,
  feedFocus,
  onCloseFeedFocus,
  collectionFocus,
  onCloseCollectionFocus,
}: {
  onOpenArticle: (id: string) => void;
  onAddFeed: () => void;
  onOpenAgent: () => void;
  onOpenDaily?: () => void;
  onTabBarVisibility?: (hidden: boolean) => void;
  feedFocus?: { id: string; title: string } | null;
  onCloseFeedFocus?: () => void;
  collectionFocus?: { id: string; title: string } | null;
  onCloseCollectionFocus?: () => void;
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
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
    remoteFeatures,
    collections,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [brokenModalOpen, setBrokenModalOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // 列表 / 网格视图切换（Folo 视图模式）
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  // 响应式：窄屏只显示核心图标，其余收进「更多」
  const { width: winWidth } = useWindowDimensions();
  const compact = winWidth < 520;
  const listRef = useRef<SectionList<Article>>(null);
  const [showTop, setShowTop] = useState(false);
  const showTopRef = useRef(false);
  // 懒加载游标：只渲染前 renderLimit 条，滑到底再增加
  const [renderLimit, setRenderLimit] = useState(RENDER_CHUNK);
  // 过滤/搜索变化时重置懒加载游标（避免旧批次残留）
  const resetRenderLimit = () => setRenderLimit(RENDER_CHUNK);
  const webPull = usePullToRefresh(refreshAll, refreshing);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);
  const scrollYRef = useRef(0);

  const unreadCount = useMemo(() => articles.filter((a) => !a.read).length, [articles]);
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
    if (feedFocus) list = list.filter((a) => a.feedId === feedFocus.id);
    if (collectionFocus) {
      const ids = new Set(
        (collections.find((c) => c.id === collectionFocus.id)?.feedIds ?? [])
      );
      list = list.filter((a) => ids.has(a.feedId));
    }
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
  }, [articles, filter, categoryFilter, query, feedById, feeds, feedFocus, collectionFocus, collections]);

  const sections = useMemo(() => {
    const groups: { title: string; data: Article[] }[] = [];
    let count = 0;
    for (const article of visible) {
      // 懒加载：只组装前 renderLimit 条，滑到底再补下一批
      if (count >= renderLimit) break;
      const label = dayGroup(article.publishedAt);
      const last = groups[groups.length - 1];
      if (last && last.title === label) {
        last.data.push(article);
      } else {
        groups.push({ title: label, data: [article] });
      }
      count += 1;
    }
    return groups;
  }, [visible, renderLimit]);

  const loadMore = () => {
    if (visible.length <= renderLimit) return;
    setRenderLimit((prev) => Math.min(prev + RENDER_CHUNK, visible.length));
  };

  // 网格视图：展平所有分组（不分日，平铺两列）
  const flatArticles = useMemo(
    () => visible.slice(0, renderLimit),
    [visible, renderLimit]
  );

  const subtitle = query.trim()
    ? t('timeline.foundArticles', { n: visible.length })
    : categoryFilter
      ? t('timeline.countCategory', {
          n: visible.length,
          name:
            categoryFilter === UNCATEGORIZED
              ? t('feeds.uncategorized')
              : (categories.find((c) => c.id === categoryFilter)?.name ?? t('feeds.uncategorized')),
        })
      : unreadCount > 0
        ? t('timeline.countAll', { unread: unreadCount, feeds: feeds.length })
        : t('timeline.countAllRead', { feeds: feeds.length });

  // 搜索联想：订阅源 / 作者 / 文章标题实时匹配，点按直接填入查询
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchOpen || !q) return [] as { type: 'feed' | 'author' | 'article'; text: string }[];
    const out: { type: 'feed' | 'author' | 'article'; text: string }[] = [];
    feeds.forEach((f) => {
      if (f.title.toLowerCase().includes(q)) out.push({ type: 'feed', text: f.title });
    });
    const authors = new Set<string>();
    articles.forEach((a) => {
      const author = (a.author ?? '').trim();
      if (author && author.toLowerCase().includes(q)) authors.add(author);
    });
    authors.forEach((a) => out.push({ type: 'author', text: a }));
    articles.forEach((a) => {
      if (a.title.toLowerCase().includes(q)) out.push({ type: 'article', text: a.title });
    });
    const seen = new Set<string>();
    return out
      .filter((s) => {
        if (seen.has(s.text)) return false;
        seen.add(s.text);
        return true;
      })
      .slice(0, 6);
  }, [query, searchOpen, feeds, articles]);

  const closeSearch = () => {
    if (query.trim()) addSearchHistory(query.trim());
    setSearchOpen(false);
    setQuery('');
    resetRenderLimit();
  };

  // 全部标为已读不可恢复，确认一次再执行；web 端用 window.confirm（RN Alert 在 web 上不可靠）
  const confirmMarkAllRead = () => {
    if (unreadCount === 0) return;
    if (Platform.OS === 'web') {
      if (window.confirm(t('timeline.markAllReadConfirm', { n: unreadCount }))) markAllRead();
      return;
    }
    Alert.alert(
      t('timeline.markAllReadTitle'),
      t('timeline.markAllReadMessage', { n: unreadCount }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('timeline.markRead'), onPress: () => markAllRead() },
      ]
    );
  };

  // web 快捷键
  useShortcut('search', () => setSearchOpen(true));
  useShortcut('markAllRead', confirmMarkAllRead);
  const scrollByKey = useCallback(
    (dy: number) => {
      const list = listRef.current as unknown as {
        getScrollResponder?: () => {
          scrollTo?: (opts: { y: number; animated?: boolean }) => void;
        } | null;
      } | null;
      const responder = list?.getScrollResponder?.();
      responder?.scrollTo?.({ y: Math.max(0, scrollYRef.current + dy), animated: true });
    },
    [listRef]
  );
  useShortcut('timeline:next', () => scrollByKey(520));
  useShortcut('timeline:prev', () => scrollByKey(-520));

  const emptyState = query.trim()
    ? {
        glyph: '◌',
        title: t('timeline.emptySearchTitle'),
        description: t('timeline.emptySearchDesc'),
      }
    : filter === 'starred'
      ? {
          glyph: '★',
          title: t('saved.emptyStarred'),
          description: t('timeline.emptyStarredDesc'),
        }
      : filter === 'unread'
        ? {
            glyph: '◌',
            title: t('timeline.emptyUnreadTitle'),
            description: t('timeline.emptyUnreadDesc'),
          }
        : {
            glyph: '◌',
            title: feeds.length === 0 ? t('timeline.emptyFeedsTitle') : t('timeline.emptyTitle'),
            description:
              feeds.length === 0 ? t('timeline.emptyFeedsDesc') : t('timeline.emptyDesc'),
          };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = event.nativeEvent.contentOffset.y;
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


  const headerContent = (
          <View>
            <PullToRefreshIndicator pull={webPull.pull} refreshing={refreshing} />
            <ScreenHeader
              eyebrow="DRIFT · RSS"
              title={greeting()}
              subtitle={subtitle}
              right={
                <View style={styles.headerActions}>
                  {/* 核心图标：始终显示 */}
                  <IconButton
                    icon="newspaper-outline"
                    label={t('settings.daily')}
                    onPress={() => onOpenDaily?.()}
                  />
                  <IconButton
                    icon="mail-unread-outline"
                    activeIcon="mail-unread"
                    active={filter === 'unread'}
                    badge={unreadCount}
                    label={t('timeline.filterUnread')}
                    onPress={() => {
                      setFilter(filter === 'unread' ? 'all' : 'unread');
                      resetRenderLimit();
                    }}
                  />
                  <IconButton
                    icon="search-outline"
                    label={t('common.search')}
                    onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
                    active={searchOpen}
                  />
                  <IconButton
                    icon={viewMode === 'list' ? 'grid-outline' : 'list-outline'}
                    label={viewMode === 'list' ? t('timeline.gridView') : t('timeline.listView')}
                    onPress={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
                  />
                  {!compact ? (
                    <>
                      {unreadCount > 0 ? (
                        <IconButton
                          icon="checkmark-done-outline"
                          label={t('timeline.markAllReadTitle')}
                          onPress={confirmMarkAllRead}
                        />
                      ) : null}
                      {brokenFeeds.length > 0 ? (
                        <IconButton
                          icon="warning-outline"
                          activeIcon="warning"
                          active
                          badge={brokenFeeds.length}
                          label={t('timeline.brokenFeedsTitle')}
                          onPress={() => setBrokenModalOpen(true)}
                        />
                      ) : null}
                      {remoteFeatures?.showAgent !== false ? (
                        <IconButton
                          icon="sparkles-outline"
                          label={t('agent.title')}
                          onPress={onOpenAgent}
                          accent
                        />
                      ) : null}
                    </>
                  ) : (
                    <IconButton
                      icon="ellipsis-horizontal"
                      label={t('timeline.moreActions')}
                      onPress={() => setMoreOpen(true)}
                    />
                  )}
                </View>
              }
            />

            {searchOpen ? (
              <View>
                <View style={[styles.searchRow, { backgroundColor: palette.surfaceAlt }]}>
                  <Ionicons name="search" size={14} color={palette.textFaint} />
                  <TextInput
                    autoFocus
                    value={query}
                    onChangeText={(q) => {
                      setQuery(q);
                      resetRenderLimit();
                    }}
                    placeholder={t('timeline.searchPlaceholder')}
                    placeholderTextColor={palette.textFaint}
                    style={[styles.searchInput, noFocusRing, { color: palette.text }]}
                    returnKeyType="search"
                    autoCorrect={false}
                  />
                  {query.length > 0 ? (
                    <Pressable hitSlop={8} onPress={() => { setQuery(''); resetRenderLimit(); }}>
                      <Ionicons name="close-circle" size={15} color={palette.textFaint} />
                    </Pressable>
                  ) : null}
                  <Pressable
                    hitSlop={8}
                    onPress={closeSearch}
                    style={({ pressed }) => [{ opacity: pressed ? 0.5 : 1 }]}
                  >
                    <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '600' }}>
                      {t('timeline.searchCancel')}
                    </Text>
                  </Pressable>
                </View>

                {/* 搜索联想浮层：绝对定位盖在下方内容上，不挤压布局 */}
                {suggestions.length > 0 ? (
                  <View
                    style={[
                      styles.suggestCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    {suggestions.map((s, index) => (
                      <React.Fragment key={`${s.type}-${s.text}`}>
                        {index > 0 ? (
                          <View style={[styles.suggestDivider, { backgroundColor: palette.border }]} />
                        ) : null}
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setQuery(s.text);
                            resetRenderLimit();
                          }}
                          style={({ pressed }) => [
                            styles.suggestRow,
                            { opacity: pressed ? 0.6 : 1 },
                          ]}
                        >
                          <Ionicons
                            name={
                              s.type === 'feed'
                                ? 'albums-outline'
                                : s.type === 'author'
                                  ? 'person-outline'
                                  : 'document-text-outline'
                            }
                            size={13}
                            color={palette.accent}
                          />
                          <Text numberOfLines={1} style={[styles.suggestText, { color: palette.text }]}>
                            {s.text}
                          </Text>
                          <Text style={{ color: palette.textFaint, fontSize: 10 }}>
                            {t(`search.suggest.${s.type}`)}
                          </Text>
                        </Pressable>
                      </React.Fragment>
                    ))}
                  </View>
                ) : null}
                {query.trim().length === 0 && searchHistory.length > 0 ? (
                  <View
                    style={[
                      styles.suggestCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.historyHead}>
                      <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
                        {t('timeline.searchHistory')}
                      </Text>
                      <Pressable hitSlop={6} onPress={clearSearchHistory}>
                        <Text style={{ color: palette.accent, fontSize: 10.5 }}>
                          {t('timeline.clearHistory')}
                        </Text>
                      </Pressable>
                    </View>
                    <View style={styles.historyChips}>
                      {searchHistory.map((q) => (
                        <Pressable
                          key={q}
                          onPress={() => {
                            setQuery(q);
                            resetRenderLimit();
                          }}
                          style={[styles.historyChip, { backgroundColor: palette.surfaceAlt }]}
                          accessibilityRole="button"
                        >
                          <Text style={{ color: palette.text, fontSize: 12 }}>{q}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {feedFocus ? (
              <Pressable
                onPress={onCloseFeedFocus}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.feedFocusRow,
                  { backgroundColor: palette.accentSoft, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="albums-outline" size={13} color={palette.accent} />
                <Text numberOfLines={1} style={{ color: palette.accent, fontSize: 11.5, fontWeight: '600', flex: 1 }}>
                  {t('timeline.feedFocus', { title: feedFocus.title })}
                </Text>
                <Ionicons name="close" size={13} color={palette.accent} />
              </Pressable>
            ) : null}

            {collectionFocus ? (
              <Pressable
                onPress={onCloseCollectionFocus}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.feedFocusRow,
                  { backgroundColor: palette.accentSoft, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="albums-outline" size={13} color={palette.accent} />
                <Text numberOfLines={1} style={{ color: palette.accent, fontSize: 11.5, fontWeight: '600', flex: 1 }}>
                  {t('timeline.collectionFocus', { title: collectionFocus.title })}
                </Text>
                <Ionicons name="close" size={13} color={palette.accent} />
              </Pressable>
            ) : null}

            {feeds.length > 1 || categories.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sourceTabs}
                keyboardShouldPersistTaps="handled"
              >
                <SourceTab
                  label={t('timeline.filterAll')}
                  color={palette.accent}
                  active={!categoryFilter}
                  onPress={() => {
                    setCategoryFilter(null);
                    resetRenderLimit();
                  }}
                />
                {categories.map((cat) => (
                  <CategoryTab
                    key={cat.id}
                    label={cat.name}
                    icon={cat.icon}
                    unread={categoryUnread.get(cat.id) ?? 0}
                    active={categoryFilter === cat.id}
                    onPress={() => {
                      setCategoryFilter(categoryFilter === cat.id ? null : cat.id);
                      resetRenderLimit();
                    }}
                  />
                ))}
                {hasUncategorized ? (
                  <CategoryTab
                    label={t('feeds.uncategorized')}
                    unread={uncategorizedUnread}
                    active={categoryFilter === UNCATEGORIZED}
                    onPress={() => {
                      setCategoryFilter(categoryFilter === UNCATEGORIZED ? null : UNCATEGORIZED);
                      resetRenderLimit();
                    }}
                  />
                ) : null}
              </ScrollView>
            ) : null}

            {lastRefreshAt ? (
              <Text style={[styles.updated, { color: palette.textFaint }]}>
                {t('timeline.lastSync', { time: clockTime(lastRefreshAt) })}
              </Text>
            ) : null}
          </View>
  );
  return (
    <View style={styles.container}>
      {viewMode === 'grid' ? (
        <FlatList
          data={flatArticles}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridColumn}
          keyboardShouldPersistTaps="handled"
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          {...webPull.scrollProps}
          onScroll={(e) => {
            handleScroll(e);
            webPull.scrollProps.onScroll(e);
            handleTabBarHide(e);
          }}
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
          ListHeaderComponent={headerContent}
          renderItem={({ item }) => (
            <View style={styles.gridCardWrap}>
              <ArticleCard
                article={item}
                feed={feedById.get(item.feedId)}
                grid
                onPress={() => onOpenArticle(item.id)}
                onToggleStar={() => toggleStar(item.id)}
              />
            </View>
          )}
          ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
          ListEmptyComponent={
            <EmptyState
              glyph={emptyState.glyph}
              title={emptyState.title}
              description={emptyState.description}
              actionLabel={
                !query.trim() && !categoryFilter && filter === 'all' ? t('timeline.addFeed') : undefined
              }
              onAction={onAddFeed}
            />
          }
        />
      ) : (
        <SectionList
          ref={listRef}
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          {...webPull.scrollProps}
          onScroll={(e) => {
            handleScroll(e);
            webPull.scrollProps.onScroll(e);
            handleTabBarHide(e);
          }}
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
          ListHeaderComponent={headerContent}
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
                    label: item.read ? t('timeline.markUnread') : t('timeline.markRead'),
                    color: palette.accent,
                    onPress: () => toggleRead(item.id),
                  },
                  {
                    key: 'star',
                    icon: item.starred ? 'star-outline' : 'star',
                    label: item.starred ? t('timeline.unstar') : t('timeline.star'),
                    color: item.starred ? palette.danger : palette.accent,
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
                !query.trim() && !categoryFilter && filter === 'all'
                  ? t('timeline.addFeed')
                  : undefined
              }
              onAction={onAddFeed}
            />
          }
        />
      )}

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

      {/* 刷新失败详情弹层：顶部图标触发，点击查看具体源与原因 */}
      <Modal
        visible={brokenModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBrokenModalOpen(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setBrokenModalOpen(false)}
        >
          <Pressable
            style={[styles.modalCard, { backgroundColor: palette.surface }]}
            onPress={() => undefined}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="warning" size={16} color={palette.danger} />
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {t('timeline.brokenFeedsTitle')}
                </Text>
              </View>
              <Pressable hitSlop={8} onPress={() => setBrokenModalOpen(false)}>
                <Ionicons name="close" size={18} color={palette.textMuted} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 260 }}>
              {brokenFeeds.length === 0 ? (
                <Text style={[styles.modalEmpty, { color: palette.textMuted }]}>
                  {t('timeline.brokenFeedsEmpty')}
                </Text>
              ) : (
                brokenFeeds.map((feed) => (
                  <View
                    key={feed.id}
                    style={[styles.modalItem, { borderTopColor: palette.border }]}
                  >
                    <View style={styles.modalItemMain}>
                      <Text
                        numberOfLines={1}
                        style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}
                      >
                        {feed.title}
                      </Text>
                      <Text numberOfLines={2} style={{ color: palette.textMuted, fontSize: 11.5 }}>
                        {feed.error}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.modalDot,
                        { backgroundColor: palette.danger },
                      ]}
                    />
                  </View>
                ))
              )}
            </ScrollView>
            {brokenFeeds.length > 0 ? (
              <Pressable
                onPress={() => {
                  setBrokenModalOpen(false);
                  refreshAll();
                }}
                disabled={refreshing}
                style={({ pressed }) => [
                  styles.modalRetry,
                  {
                    backgroundColor: palette.accent,
                    opacity: pressed || refreshing ? 0.7 : 1,
                  },
                ]}
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color={palette.accentText} />
                ) : (
                  <Text style={{ color: palette.accentText, fontSize: 13, fontWeight: '700' }}>
                    {t('timeline.brokenFeedsRetry')}
                  </Text>
                )}
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* 更多操作：窄屏时把次要图标收进这里 */}
      <Modal
        visible={moreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMoreOpen(false)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: palette.surface }]}
            onPress={() => undefined}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {t('timeline.moreActions')}
              </Text>
              <Pressable hitSlop={8} onPress={() => setMoreOpen(false)}>
                <Ionicons name="close" size={18} color={palette.textMuted} />
              </Pressable>
            </View>
            {(() => {
              const items: {
                key: string;
                icon: keyof typeof Ionicons.glyphMap;
                activeIcon?: keyof typeof Ionicons.glyphMap;
                active?: boolean;
                accent?: boolean;
                badge?: number;
                label?: string;
                onPress: () => void;
              }[] = [];
              if (unreadCount > 0)
                items.push({
                  key: 'readAll',
                  icon: 'checkmark-done-outline',
                  label: t('timeline.markAllReadTitle'),
                  onPress: confirmMarkAllRead,
                });
              if (brokenFeeds.length > 0)
                items.push({
                  key: 'broken',
                  icon: 'warning-outline',
                  activeIcon: 'warning',
                  active: true,
                  badge: brokenFeeds.length,
                  label: t('timeline.brokenFeedsTitle'),
                  onPress: () => setBrokenModalOpen(true),
                });
              if (remoteFeatures?.showAgent !== false)
                items.push({
                  key: 'agent',
                  icon: 'sparkles-outline',
                  accent: true,
                  label: t('agent.title'),
                  onPress: onOpenAgent,
                });
              return items.map((it) => (
                <Pressable
                  key={it.key}
                  onPress={() => {
                    setMoreOpen(false);
                    it.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.moreItem,
                    { borderTopColor: palette.border, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <View
                    style={[
                      styles.moreIconWrap,
                      { backgroundColor: it.accent ? palette.accentSoft : palette.surfaceAlt },
                    ]}
                  >
                    <Ionicons
                      name={it.active && it.activeIcon ? it.activeIcon : it.icon}
                      size={17}
                      color={it.accent ? palette.accent : palette.text}
                    />
                    {typeof it.badge === 'number' && it.badge > 0 ? (
                      <View style={[styles.moreBadge, { backgroundColor: palette.danger }]}>
                        <Text style={{ color: palette.accentText, fontSize: 9.5, fontWeight: '700' }}>
                          {it.badge > 99 ? '99+' : it.badge}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text
                    style={{ color: palette.text, fontSize: 13.5, fontWeight: '600', flex: 1 }}
                  >
                    {it.label}
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={palette.textFaint} />
                </Pressable>
              ));
            })()}
          </Pressable>
        </Pressable>
      </Modal>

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
    <Tip label={label}>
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
    </Tip>
  );
}

function SourceTab({
  label,
  color,
  active,
  onPress,
}: {
  label: string;
  color?: string;
  active: boolean;
  onPress: () => void;
}) {
  const { palette } = useStore();
  const dotColor = color ?? palette.textMuted;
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
  icon,
  unread,
  active,
  onPress,
}: {
  label: string;
  icon?: string;
  unread: number;
  active: boolean;
  onPress: () => void;
}) {
  const { palette } = useStore();
  const { icon: iconName, activeIcon } = categoryIconWith(label, icon);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.sourceTab, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.sourceTabInner}>
        <Ionicons
          name={active ? activeIcon : iconName}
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
  if (diff <= 0) return tModule('timeline.today');
  if (diff === 1) return tModule('timeline.yesterday');
  if (diff < 7) return tModule('timeline.daysAgo', { n: diff });
  return tModule('timeline.monthDay', { month: d.getMonth() + 1, day: d.getDate() });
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
    marginTop: space.sm,
    paddingHorizontal: space.md,
    height: 38,
    borderRadius: radius.pill,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  suggestCard: {
    // 浮层：绝对定位挂在搜索框正下方，不占用布局高度，下方内容不动
    position: 'absolute',
    top: 42,
    left: space.xl,
    right: space.xl,
    zIndex: 10,
    elevation: 3,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: space.md,
    paddingVertical: 9,
  },
  suggestText: {
    flex: 1,
    fontSize: 12.5,
  },
  suggestDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 34,
  },
  historyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    paddingTop: 8,
    paddingBottom: 2,
  },
  historyChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: space.md,
    paddingBottom: 10,
  },
  historyChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  feedFocusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: space.xl,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 8,
    borderRadius: radius.md,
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
  // 网格视图两列布局：固定百分比宽度，避免奇数项最后一行被拉伸为整行
  gridColumn: {
    paddingHorizontal: space.xl,
    justifyContent: 'space-between',
  },
  gridCardWrap: {
    width: '48.5%',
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
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalEmpty: {
    fontSize: 13,
    paddingVertical: space.sm,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  modalItemMain: { flex: 1, gap: 3 },
  modalDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  moreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md - 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  moreIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBadge: {
    position: 'absolute',
    right: -4,
    top: -5,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalRetry: {
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});