import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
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
import type { Article, Note, TrashItem } from '../types';

type SavedTab = 'starred' | 'notes' | 'trash';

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
    toggleRead,
    trash,
    moveArticleToTrash,
    removeNoteToTrash,
    clearTrash,
    showToast,
    refreshing,
    refreshAll,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<SavedTab>('starred');
  const webPull = usePullToRefresh(refreshAll, refreshing);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);

  const saved = useMemo(
    () => articles.filter((a) => a.starred).sort((a, b) => b.publishedAt - a.publishedAt),
    [articles]
  );
  const feedById = useMemo(() => new Map(feeds.map((f) => [f.id, f])), [feeds]);

  const subtitle =
    tab === 'notes'
      ? t('saved.subtitleNotes', { n: notes.length })
      : tab === 'trash'
        ? t('saved.subtitleTrash', { n: trash.length })
        : saved.length > 0
          ? t('saved.subtitleArticles', { n: saved.length })
          : t('saved.subtitleEmpty');

  const data = tab === 'notes' ? notes : tab === 'trash' ? trash : saved;

  const confirmClearTrash = () => {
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
  };

  return (
    <FlatList<Article | Note | TrashItem>
      data={data}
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
          <ScreenHeader eyebrow={t('saved.eyebrow')} title={t('saved.title')} subtitle={subtitle} />
          <View style={[styles.segRow, { backgroundColor: palette.surfaceAlt }]}>
            {(
              [
                ['starred', `${t('saved.tabStarred')} ${saved.length}`],
                ['notes', `${t('saved.tabNotes')} ${notes.length}`],
                ['trash', `${t('saved.tabTrash')} ${trash.length}`],
              ] as [SavedTab, string][]
            ).map(([key, label]) => {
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
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {tab === 'trash' && trash.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={confirmClearTrash}
              style={({ pressed }) => [styles.clearTrashBtn, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="trash-bin-outline" size={14} color={palette.danger} />
              <Text style={[styles.clearTrashText, { color: palette.danger }]}>
                {t('saved.clearTrash')}
              </Text>
            </Pressable>
          ) : null}
          <View style={{ height: space.md }} />
        </View>
      }
      renderItem={({ item }) => {
        if (tab === 'trash') {
          return <TrashRow item={item as TrashItem} />;
        }
        if ('text' in item) {
          const note = item as Note;
          const noteArticle = articles.find((a) => a.id === note.articleId);
          const noteFeed = noteArticle ? feedById.get(noteArticle.feedId) : undefined;
          const noteCat = noteFeed?.categoryId
            ? categories.find((c) => c.id === noteFeed.categoryId)?.name
            : undefined;
          return (
            <View style={[styles.noteCard, { backgroundColor: palette.surface }]}>
              <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 21 }}>
                {note.text}
              </Text>
              <View style={styles.noteMeta}>
                <Text
                  numberOfLines={1}
                  style={{ color: palette.textFaint, fontSize: 10.5, flex: 1 }}
                >
                  《{note.articleTitle}》 · {note.feedTitle}
                  {noteCat ? ` · ${noteCat}` : ''} · {relativeTime(note.createdAt)}
                </Text>
                <Pressable
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('article.noteDelete')}
                  onPress={() => {
                    removeNoteToTrash(note.id);
                    showToast(t('saved.trashMoved'));
                  }}
                >
                  <Ionicons name="trash-outline" size={15} color={palette.textFaint} />
                </Pressable>
              </View>
            </View>
          );
        }
        const article = item as Article;
        return (
          <View style={styles.cardWrap}>
            <SwipeableRow
              actions={[
                {
                  key: 'read',
                  icon: article.read ? 'mail-outline' : 'checkmark',
                  label: article.read ? t('timeline.markUnread') : t('timeline.markRead'),
                  color: palette.accent,
                  onPress: () => toggleRead(article.id),
                },
                {
                  key: 'unstar',
                  icon: 'trash-outline',
                  label: t('saved.purge'),
                  color: palette.danger,
                  onPress: () => {
                    moveArticleToTrash(article.id);
                    showToast(t('saved.trashMoved'));
                  },
                },
              ]}
            >
              <ArticleCard
                article={article}
                feed={feedById.get(article.feedId)}
                onPress={() => onOpenArticle(article.id)}
                onToggleStar={() => {
                  moveArticleToTrash(article.id);
                  showToast(t('saved.trashMoved'));
                }}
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
        ) : tab === 'trash' ? (
          <EmptyState
            glyph="🗑"
            title={t('saved.trashEmpty')}
            description={t('saved.trashEmptyDesc')}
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

/** 回收站单行：类型标识 + 内容 + 恢复/彻底删除 */
function TrashRow({ item }: { item: TrashItem }) {
  const { palette, restoreTrash, purgeTrash, showToast } = useStore();
  const { t } = useI18n();
  const isArticle = item.kind === 'article';
  const title = isArticle ? item.article?.title ?? '' : item.note?.text ?? '';
  const meta = isArticle
    ? item.article?.summary || t('saved.trashKindArticle')
    : `${t('saved.trashKindNote')} · ${item.note?.articleTitle ?? ''}`;

  return (
    <View style={[styles.trashCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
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
  trashCard: {
    marginHorizontal: space.xl,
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
  clearTrashBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginHorizontal: space.xl,
    marginTop: space.md,
  },
  clearTrashText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
