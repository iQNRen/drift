import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from '../components/ArticleCard';
import { EmptyState } from '../components/EmptyState';
import { PullToRefreshIndicator, usePullToRefresh } from '../components/PullToRefresh';
import { ScreenHeader } from '../components/ScreenHeader';
import { SwipeableRow } from '../components/SwipeableRow';
import { relativeTime } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useTabBarHide } from '../lib/useTabBarHide';
import { useStore } from '../store';
import { radius, space } from '../theme';
import type { Article, Note } from '../types';

export function SavedScreen({
  onOpenArticle,
  onGoTimeline,
  onTabBarVisibility,
}: {
  onOpenArticle: (id: string) => void;
  onGoTimeline: () => void;
  onTabBarVisibility?: (hidden: boolean) => void;
}) {
  const {
    articles,
    feeds,
    notes,
    categories,
    palette,
    toggleStar,
    toggleRead,
    removeNote,
    showToast,
    refreshing,
    refreshAll,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'starred' | 'notes'>('starred');
  const webPull = usePullToRefresh(refreshAll, refreshing);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);

  const saved = useMemo(
    () => articles.filter((a) => a.starred).sort((a, b) => b.publishedAt - a.publishedAt),
    [articles]
  );
  const feedById = useMemo(() => new Map(feeds.map((f) => [f.id, f])), [feeds]);

  return (
    <FlatList<Article | Note>
      data={tab === 'notes' ? notes : saved}
      keyExtractor={(item) => item.id}
      {...webPull.scrollProps}
      onScroll={(event) => {
        webPull.scrollProps.onScroll(event);
        handleTabBarHide(event);
      }}
      scrollEventThrottle={24}
      contentContainerStyle={{
        paddingTop: insets.top + space.xs,
        paddingBottom: 86 + insets.bottom,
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
          <PullToRefreshIndicator pull={webPull.pull} refreshing={refreshing} />
          <ScreenHeader
            eyebrow={t('saved.eyebrow')}
            title={t('saved.title')}
            subtitle={
              tab === 'notes'
                ? t('saved.subtitleNotes', { n: notes.length })
                : saved.length > 0
                  ? t('saved.subtitleArticles', { n: saved.length })
                  : t('saved.subtitleEmpty')
            }
          />
          <View style={[styles.segRow, { backgroundColor: palette.surfaceAlt }]}>
            {(['starred', 'notes'] as const).map((key) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(key)}
                  style={[styles.segItem, active && { backgroundColor: palette.surface }]}
                >
                  <Text
                    style={{
                      color: active ? palette.text : palette.textMuted,
                      fontSize: 12.5,
                      fontWeight: active ? '700' : '500',
                    }}
                  >
                    {key === 'starred'
                      ? `${t('saved.tabStarred')} ${saved.length}`
                      : `${t('saved.tabNotes')} ${notes.length}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ height: space.md }} />
        </View>
      }
      renderItem={({ item }) => {
        if ('text' in item) {
          // 笔记卡片：经 articleId → feed → category 解析所属分类
          const noteArticle = articles.find((a) => a.id === item.articleId);
          const noteFeed = noteArticle ? feedById.get(noteArticle.feedId) : undefined;
          const noteCat = noteFeed?.categoryId
            ? categories.find((c) => c.id === noteFeed.categoryId)?.name
            : undefined;
          return (
            <View style={[styles.noteCard, { backgroundColor: palette.surface }]}>
              <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 21 }}>
                {item.text}
              </Text>
              <View style={styles.noteMeta}>
                <Text
                  numberOfLines={1}
                  style={{ color: palette.textFaint, fontSize: 10.5, flex: 1 }}
                >
                  《{item.articleTitle}》 · {item.feedTitle}
                  {noteCat ? ` · ${noteCat}` : ''} · {relativeTime(item.createdAt)}
                </Text>
                <Pressable
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('article.noteDelete')}
                  onPress={() => {
                    removeNote(item.id);
                    showToast(t('saved.noteDeleted'));
                  }}
                >
                  <Ionicons name="trash-outline" size={15} color={palette.textFaint} />
                </Pressable>
              </View>
            </View>
          );
        }
        return (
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
                  icon: 'star-outline',
                  label: t('timeline.unstar'),
                  color: palette.danger,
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
        );
      }}
      ItemSeparatorComponent={() => <View style={{ height: space.sm + 2 }} />}
      ListEmptyComponent={
        tab === 'notes' ? (
          <EmptyState
            glyph="✎"
            title={t('saved.emptyNotes')}
            description={t('saved.emptyNotesDesc')}
          />
        ) : (
          <EmptyState
            glyph="★"
            title={t('saved.emptyStarred')}
            description={t('saved.emptyStarredDesc')}
            actionLabel={t('saved.goTimeline')}
            onAction={onGoTimeline}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    paddingHorizontal: space.xl,
  },
  noteCard: {
    marginHorizontal: space.xl,
    padding: space.lg,
    borderRadius: radius.lg,
    gap: space.md,
  },
  noteMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  segRow: {
    flexDirection: 'row',
    marginHorizontal: space.xl,
    marginTop: space.md,
    padding: 3,
    borderRadius: radius.pill,
    gap: 4,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
});
