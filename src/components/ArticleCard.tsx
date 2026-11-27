import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Article, Feed } from '../types';
import { useStore } from '../store';
import { radius, space } from '../theme';
import { relativeTime } from '../lib/format';
import { applyTitleRewrite } from '../lib/plugins';
import { useI18n } from '../lib/i18n';
import { FeedAvatar } from './FeedAvatar';

export function ArticleCard({
  article,
  feed,
  onPress,
  onToggleStar,
  grid,
}: {
  article: Article;
  feed?: Feed;
  onPress: () => void;
  onToggleStar?: () => void;
  /** 网格视图：竖向卡片（封面在上、标题摘要在下），用于时间线网格模式 */
  grid?: boolean;
}) {
  const { palette, categories, plugins } = useStore();
  const { t } = useI18n();
  const [imgFailed, setImgFailed] = useState(false);
  const showCover = Boolean(article.cover) && !imgFailed;
  const title = applyTitleRewrite(article.title, plugins);
  const catName = feed?.categoryId
    ? categories.find((c) => c.id === feed.categoryId)?.name
    : undefined;

  if (grid) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.cardGrid,
          { backgroundColor: palette.surface, opacity: pressed ? 0.86 : 1 },
        ]}
      >
        {showCover ? (
          <Image
            source={{ uri: article.cover as string }}
            style={[styles.coverGrid, { backgroundColor: palette.surfaceAlt }]}
            onError={() => setImgFailed(true)}
          />
        ) : null}
        <View style={styles.bodyGrid}>
          <Text
            numberOfLines={2}
            style={[styles.titleGrid, { color: article.read ? palette.textMuted : palette.text }]}
          >
            {title}
          </Text>
          {article.summary ? (
            <Text numberOfLines={2} style={[styles.summaryGrid, { color: palette.textMuted }]}>
              {article.summary}
            </Text>
          ) : null}
          <View style={styles.metaGrid}>
            <Text numberOfLines={1} style={[styles.sourceGrid, { color: palette.textMuted }]}>
              {feed?.title ?? t('articleCard.unknownFeed')}
            </Text>
            <Text style={[styles.dot, { color: palette.textFaint }]}>·</Text>
            <Text style={[styles.timeGrid, { color: palette.textFaint }]}>
              {relativeTime(article.publishedAt)}
            </Text>
          </View>
          {!article.read ? (
            <View style={[styles.unread, { backgroundColor: palette.accent }]} />
          ) : null}
        </View>
        {onToggleStar ? (
          <Pressable
            hitSlop={10}
            onPress={onToggleStar}
            accessibilityRole="button"
            accessibilityLabel={article.starred ? t('timeline.unstar') : t('timeline.star')}
            style={({ pressed }) => [styles.starBtn, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Ionicons
              name={article.starred ? 'star' : 'star-outline'}
              size={15}
              color={article.starred ? palette.accent : palette.textFaint}
            />
          </Pressable>
        ) : null}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.surface,
          opacity: pressed ? 0.86 : 1,
        },
      ]}
    >
      <View style={styles.body}>
        <View style={styles.meta}>
          <FeedAvatar feed={feed} size={15} />
          <Text numberOfLines={1} style={[styles.source, { color: palette.textMuted }]}>
            {feed?.title ?? t('articleCard.unknownFeed')}
          </Text>
          <Text style={[styles.dot, { color: palette.textFaint }]}>·</Text>
          <Text style={[styles.time, { color: palette.textFaint }]}>
            {relativeTime(article.publishedAt)}
          </Text>
          {catName ? (
            <>
              <Text style={[styles.dot, { color: palette.textFaint }]}>·</Text>
              <View style={[styles.catChip, { backgroundColor: palette.accentSoft }]}>
                <Text
                  numberOfLines={1}
                  style={{ color: palette.accent, fontSize: 10, fontWeight: '600' }}
                >
                  {catName}
                </Text>
              </View>
            </>
          ) : null}
          {!article.read ? (
            <View style={[styles.unread, { backgroundColor: palette.accent }]} />
          ) : null}
        </View>

        <Text
          numberOfLines={2}
          style={[styles.title, { color: article.read ? palette.textMuted : palette.text }]}
        >
          {title}
        </Text>

        {article.summary ? (
          <Text numberOfLines={2} style={[styles.summary, { color: palette.textMuted }]}>
            {article.summary}
          </Text>
        ) : null}

        {/* 星标固定在内容区右上角（放在 body 内，避免压住右侧封面图） */}
        {onToggleStar ? (
          <Pressable
            hitSlop={10}
            onPress={onToggleStar}
            accessibilityRole="button"
            accessibilityLabel={article.starred ? t('timeline.unstar') : t('timeline.star')}
            style={({ pressed }) => [styles.starBtn, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Ionicons
              name={article.starred ? 'star' : 'star-outline'}
              size={15}
              color={article.starred ? palette.accent : palette.textFaint}
            />
          </Pressable>
        ) : null}
      </View>

      {showCover ? (
        <Image
          source={{ uri: article.cover as string }}
          style={[styles.cover, { backgroundColor: palette.surfaceAlt }]}
          onError={() => setImgFailed(true)}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    padding: space.md + 2,
    gap: space.md,
  },
  body: {
    flex: 1,
    gap: 5,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 16,
  },
  source: {
    fontSize: 10.5,
    fontWeight: '600',
    maxWidth: 130,
  },
  dot: {
    fontSize: 10,
  },
  time: {
    fontSize: 10.5,
  },
  catChip: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    maxWidth: 88,
  },
  unread: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginLeft: 1,
  },
  starBtn: {
    position: 'absolute',
    top: -3,
    right: -3,
    padding: 2,
  },
  title: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  summary: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  cover: {
    width: 62,
    height: 62,
    borderRadius: 10,
    alignSelf: 'center',
  },
  // 网格视图（竖向卡片）
  cardGrid: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  coverGrid: {
    width: '100%',
    height: 96,
  },
  bodyGrid: {
    padding: space.md,
    gap: 5,
  },
  titleGrid: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  summaryGrid: {
    fontSize: 12,
    lineHeight: 17,
  },
  metaGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  sourceGrid: {
    fontSize: 10.5,
    fontWeight: '600',
    maxWidth: 100,
  },
  timeGrid: {
    fontSize: 10.5,
  },
});