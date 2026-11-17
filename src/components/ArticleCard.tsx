import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Article, Feed } from '../types';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import { relativeTime } from '../lib/format';
import { FeedAvatar } from './FeedAvatar';

export function ArticleCard({
  article,
  feed,
  onPress,
  onToggleStar,
}: {
  article: Article;
  feed?: Feed;
  onPress: () => void;
  onToggleStar?: () => void;
}) {
  const { palette } = useStore();
  const [imgFailed, setImgFailed] = useState(false);
  const showCover = Boolean(article.cover) && !imgFailed;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          opacity: pressed ? 0.86 : 1,
          transform: [{ scale: pressed ? 0.995 : 1 }],
        },
      ]}
    >
      <View style={styles.body}>
        <View style={styles.meta}>
          <FeedAvatar feed={feed} size={18} />
          <Text
            numberOfLines={1}
            style={[styles.source, { color: feed?.color ?? palette.textMuted }]}
          >
            {feed?.title ?? '未知订阅源'}
          </Text>
          <Text style={[styles.dot, { color: palette.textFaint }]}>·</Text>
          <Text style={[styles.time, { color: palette.textMuted }]}>
            {relativeTime(article.publishedAt)}
          </Text>
          {!article.read ? (
            <View style={[styles.unread, { backgroundColor: palette.accent }]} />
          ) : null}
        </View>

        <Text
          numberOfLines={3}
          style={[styles.title, { color: article.read ? palette.textMuted : palette.text }]}
        >
          {article.title}
        </Text>

        {article.summary ? (
          <Text numberOfLines={2} style={[styles.summary, { color: palette.textMuted }]}>
            {article.summary}
          </Text>
        ) : null}
      </View>

      {showCover ? (
        <Image
          source={{ uri: article.cover as string }}
          style={styles.cover}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <View
          style={[
            styles.cover,
            styles.coverFallback,
            { backgroundColor: `${feed?.color ?? palette.accent}14` },
          ]}
        >
          <View style={[styles.coverOrb, { backgroundColor: `${feed?.color ?? palette.accent}33` }]} />
          <Text style={[styles.coverGlyph, { color: feed?.color ?? palette.accent }]}>
            {(feed?.title ?? 'R').slice(0, 1)}
          </Text>
        </View>
      )}

      {onToggleStar ? (
        <Pressable
          hitSlop={10}
          onPress={onToggleStar}
          style={({ pressed }) => [styles.star, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text
            style={{
              fontSize: 13,
              color: article.starred ? palette.accent : palette.textFaint,
            }}
          >
            {article.starred ? '★' : '☆'}
          </Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    gap: space.md,
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  source: {
    fontSize: typeScale.micro,
    fontWeight: '700',
    maxWidth: 120,
  },
  dot: {
    fontSize: typeScale.micro,
  },
  time: {
    fontSize: typeScale.micro,
  },
  unread: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: 2,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '650',
    letterSpacing: -0.2,
  },
  summary: {
    fontSize: typeScale.caption,
    lineHeight: 18,
  },
  cover: {
    width: 82,
    height: 82,
    borderRadius: radius.md,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  coverFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverOrb: {
    position: 'absolute',
    width: 70,
    height: 70,
    borderRadius: 35,
    right: -18,
    bottom: -22,
  },
  coverGlyph: {
    fontSize: 26,
    fontWeight: '800',
    opacity: 0.75,
  },
  star: {
    position: 'absolute',
    right: 18,
    bottom: 10,
  },
});