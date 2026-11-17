import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from '../components/ArticleCard';
import { EmptyState } from '../components/EmptyState';
import { FilterChips } from '../components/FilterChips';
import { ScreenHeader } from '../components/ScreenHeader';
import { greeting } from '../lib/format';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { TimelineFilter } from '../types';

export function TimelineScreen({
  onOpenArticle,
  onAddFeed,
}: {
  onOpenArticle: (id: string) => void;
  onAddFeed: () => void;
}) {
  const {
    articles,
    feeds,
    palette,
    refreshing,
    lastRefreshAt,
    refreshAll,
    toggleStar,
  } = useStore();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const unreadCount = useMemo(() => articles.filter((a) => !a.read).length, [articles]);
  const starredCount = useMemo(() => articles.filter((a) => a.starred).length, [articles]);
  const brokenFeeds = feeds.filter((f) => f.error);

  const feedById = useMemo(() => new Map(feeds.map((f) => [f.id, f])), [feeds]);

  const visible = useMemo(() => {
    if (filter === 'unread') return articles.filter((a) => !a.read);
    if (filter === 'starred') return articles.filter((a) => a.starred);
    return articles;
  }, [articles, filter]);

  const sections = useMemo(() => {
    const groups: { title: string; data: typeof articles }[] = [];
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

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => item.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{
        paddingBottom: 120 + insets.bottom,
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
            subtitle={
              unreadCount > 0
                ? `${unreadCount} 篇未读 · 来自 ${feeds.length} 个订阅源`
                : `都读完了，来自 ${feeds.length} 个订阅源`
            }
            right={
              <Pressable
                onPress={refreshAll}
                style={({ pressed }) => [
                  styles.circleButton,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color={palette.accent} />
                ) : (
                  <Text style={{ color: palette.text, fontSize: 16 }}>⟳</Text>
                )}
              </Pressable>
            }
          />

          <View style={styles.chipsRow}>
            <FilterChips<TimelineFilter>
              value={filter}
              onChange={setFilter}
              items={[
                { key: 'all', label: '全部', count: articles.length },
                { key: 'unread', label: '未读', count: unreadCount },
                { key: 'starred', label: '收藏', count: starredCount },
              ]}
            />
          </View>

          {brokenFeeds.length > 0 ? (
            <View
              style={[
                styles.notice,
                { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
              ]}
            >
              <Text style={{ color: palette.danger, fontSize: 12, fontWeight: '600' }}>
                {brokenFeeds.length} 个源刷新失败
              </Text>
              <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 11.5 }}>
                {brokenFeeds[0].title}：{brokenFeeds[0].error}
              </Text>
            </View>
          ) : lastRefreshAt ? (
            <Text style={[styles.updated, { color: palette.textFaint }]}>
              上次同步 {new Date(lastRefreshAt).toLocaleTimeString().slice(0, 5)}
            </Text>
          ) : null}
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>{section.title}</Text>
      )}
      renderItem={({ item }) => (
        <View style={styles.cardWrap}>
          <ArticleCard
            article={item}
            feed={feedById.get(item.feedId)}
            onPress={() => onOpenArticle(item.id)}
            onToggleStar={() => toggleStar(item.id)}
          />
        </View>
      )}
      ListEmptyComponent={
        <EmptyState
          glyph="◌"
          title={filter === 'starred' ? '还没有收藏' : '这里很安静'}
          description={
            filter === 'starred'
              ? '在文章里点一下星标，稍后回来读。'
              : filter === 'unread'
                ? '未读清零了，去订阅源里加几个新源吧。'
                : '还没有订阅任何内容，先添加一个 RSS 源。'
          }
          actionLabel={filter === 'all' ? '添加订阅源' : undefined}
          onAction={onAddFeed}
        />
      }
    />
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
  chipsRow: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    marginHorizontal: space.xl,
    marginTop: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  updated: {
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    fontSize: typeScale.micro,
  },
  sectionTitle: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.sm,
    fontSize: typeScale.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  cardWrap: {
    paddingHorizontal: space.xl,
    paddingBottom: space.sm + 2,
  },
});