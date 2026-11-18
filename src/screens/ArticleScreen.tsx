import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedAvatar } from '../components/FeedAvatar';
import { fullDate, readingMinutes } from '../lib/format';
import { extractKeyPoints } from '../lib/summarize';
import { useStore } from '../store';
import { radius, readerFontSizes, space } from '../theme';
import type { Feed } from '../types';

export function ArticleScreen({
  articleId,
  onClose,
}: {
  articleId: string;
  onClose: () => void;
}) {
  const { articles, feeds, palette, readerFont, toggleStar, showToast } = useStore();
  const insets = useSafeAreaInsets();
  const [imgFailed, setImgFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  const article = articles.find((a) => a.id === articleId);
  const feed = feeds.find((f) => f.id === article?.feedId);
  const font = readerFontSizes[readerFont];
  const titleSize = readerFont === 'large' ? 29 : readerFont === 'small' ? 24 : 26;
  const titleLine = readerFont === 'large' ? 38 : readerFont === 'small' ? 32 : 35;

  const paragraphs = useMemo(() => {
    if (!article) return [] as string[];
    return article.content
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [article]);

  const keyPoints = useMemo(() => {
    if (!article) return [] as string[];
    const body = article.content || article.summary;
    if (body.replace(/\s/g, '').length < 120) return [];
    return extractKeyPoints(body, 3);
  }, [article]);

  if (!article) return null;

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const max = contentSize.height - layoutMeasurement.height;
    if (max <= 0) return;
    const next = Math.min(1, Math.max(0, contentOffset.y / max));
    if (Math.abs(next - progressRef.current) > 0.015 || next === 1) {
      progressRef.current = next;
      setProgress(next);
    }
  };

  const openOriginal = () => {
    Linking.openURL(article.link).catch(() => showToast('无法打开原文链接'));
  };

  const shareArticle = () => {
    Share.share({
      title: article.title,
      message: `${article.title}\n${article.link}`,
    }).catch(() => showToast('分享失败'));
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={({ pressed }) => [
            styles.roundButton,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-back" size={18} color={palette.text} />
        </Pressable>
        <MetaSource feed={feed} palette={palette} />
        <View style={styles.topActions}>
          <Pressable
            onPress={shareArticle}
            hitSlop={10}
            style={({ pressed }) => [
              styles.roundButton,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            <Ionicons name="share-outline" size={17} color={palette.text} />
          </Pressable>
          <Pressable
            onPress={() => toggleStar(article.id)}
            hitSlop={10}
            style={({ pressed }) => [
              styles.roundButton,
              {
                backgroundColor: article.starred ? palette.accentSoft : palette.surface,
                borderColor: article.starred ? palette.accent : palette.border,
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            <Ionicons
              name={article.starred ? 'star' : 'star-outline'}
              size={17}
              color={article.starred ? palette.accent : palette.text}
            />
          </Pressable>
        </View>
      </View>

      <View style={[styles.progressTrack, { backgroundColor: palette.border }]}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: palette.accent,
              width: `${Math.round(progress * 100)}%` as `${number}%`,
            },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: space.xl,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={24}
      >
        <View style={styles.kickerRow}>
          <View style={[styles.kickerDot, { backgroundColor: feed?.color ?? palette.accent }]} />
          <Text style={[styles.kicker, { color: palette.textMuted }]}>
            {(feed?.title ?? '阅读').toUpperCase()}
          </Text>
        </View>

        <Text
          style={[
            styles.title,
            { color: palette.text, fontSize: titleSize, lineHeight: titleLine },
          ]}
        >
          {article.title}
        </Text>

        <View style={styles.byline}>
          {article.author ? (
            <>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                {article.author}
              </Text>
              <Text style={{ color: palette.textFaint, fontSize: 11 }}>·</Text>
            </>
          ) : null}
          <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
            {fullDate(article.publishedAt)}
          </Text>
          <Text style={{ color: palette.textFaint, fontSize: 11 }}>·</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
            {readingMinutes(article.content || article.summary)} 分钟
          </Text>
        </View>

        {article.cover && !imgFailed ? (
          <Image
            source={{ uri: article.cover }}
            style={[styles.hero, { backgroundColor: palette.surfaceAlt }]}
            onError={() => setImgFailed(true)}
          />
        ) : null}

        {keyPoints.length >= 2 ? (
          <View
            style={[
              styles.keyCard,
              { backgroundColor: palette.surface, borderLeftColor: palette.accent },
            ]}
          >
            <View style={styles.keyHeader}>
              <Text style={[styles.keyTitle, { color: palette.accent }]}>要点</Text>
              <Text style={[styles.keyBadge, { color: palette.textFaint }]}>本地生成</Text>
            </View>
            {keyPoints.map((point, index) => (
              <View key={index} style={styles.keyRow}>
                <Text style={[styles.keyIndex, { color: palette.accent }]}>{index + 1}</Text>
                <Text style={[styles.keyText, { color: palette.text }]}>{point}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.prose}>
          {paragraphs.length > 0 ? (
            paragraphs.map((p, index) => (
              <Text
                key={index}
                style={[
                  styles.paragraph,
                  { color: palette.text, fontSize: font.body, lineHeight: font.line },
                ]}
              >
                {p}
              </Text>
            ))
          ) : (
            <Text
              style={[
                styles.paragraph,
                { color: palette.textMuted, fontSize: font.body, lineHeight: font.line },
              ]}
            >
              这个源没有提供正文，点下方按钮阅读原文。
            </Text>
          )}
        </View>

        <Pressable
          onPress={openOriginal}
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: palette.text, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={{ color: palette.bg, fontSize: 13.5, fontWeight: '700' }}>
            阅读原文
          </Text>
          <Ionicons name="arrow-up-outline" size={14} color={palette.bg} />
        </Pressable>

        <Text style={[styles.footnote, { color: palette.textFaint }]}>
          由订阅源提供，保存在本机阅读缓存中
        </Text>
      </ScrollView>
    </View>
  );
}

function MetaSource({
  feed,
  palette,
}: {
  feed?: Feed;
  palette: ReturnType<typeof useStore>['palette'];
}) {
  return (
    <View style={styles.metaSource}>
      <FeedAvatar feed={feed} size={20} />
      <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 12, fontWeight: '600' }}>
        {feed?.title ?? '文章'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  roundButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: {
    flexDirection: 'row',
    gap: 6,
  },
  metaSource: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2,
    marginHorizontal: space.lg,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: 2,
    borderRadius: 1,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: space.lg,
  },
  kickerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  title: {
    marginTop: space.sm,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  byline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: space.sm + 2,
    flexWrap: 'wrap',
  },
  hero: {
    marginTop: space.lg,
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.md,
  },
  keyCard: {
    marginTop: space.lg,
    padding: space.lg,
    borderRadius: radius.md,
    borderLeftWidth: 2,
    gap: space.md,
  },
  keyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  keyTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  keyBadge: {
    fontSize: 10,
  },
  keyRow: {
    flexDirection: 'row',
    gap: space.sm,
  },
  keyIndex: {
    fontSize: 10.5,
    fontWeight: '800',
    lineHeight: 19,
    width: 13,
  },
  keyText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
  },
  prose: {
    marginTop: space.lg,
    gap: space.lg,
  },
  paragraph: {
    letterSpacing: 0.1,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: radius.md,
    marginTop: space.xl,
  },
  footnote: {
    marginTop: space.lg,
    fontSize: 10,
    lineHeight: 16,
    textAlign: 'center',
  },
});