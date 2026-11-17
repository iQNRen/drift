import React, { useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedAvatar } from '../components/FeedAvatar';
import { fullDate, readingMinutes } from '../lib/format';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { Article, Feed } from '../types';

export function ArticleScreen({
  articleId,
  onClose,
}: {
  articleId: string;
  onClose: () => void;
}) {
  const { articles, feeds, palette, toggleStar } = useStore();
  const insets = useSafeAreaInsets();
  const [imgFailed, setImgFailed] = useState(false);

  const article = articles.find((a) => a.id === articleId);
  const feed = feeds.find((f) => f.id === article?.feedId);

  const paragraphs = useMemo(() => {
    if (!article) return [] as string[];
    return article.content
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [article]);

  if (!article) return null;

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={({ pressed }) => [
            styles.roundButton,
            { backgroundColor: palette.surface, borderColor: palette.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={{ color: palette.text, fontSize: 17, marginTop: -2 }}>‹</Text>
        </Pressable>
        <MetaSource feed={feed} palette={palette} />
        <Pressable
          onPress={() => toggleStar(article.id)}
          hitSlop={10}
          style={({ pressed }) => [
            styles.roundButton,
            { backgroundColor: palette.surface, borderColor: palette.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={{ color: article.starred ? palette.accent : palette.textFaint, fontSize: 17 }}>
            {article.starred ? '★' : '☆'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: space.xl,
          paddingBottom: insets.bottom + 48,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.kicker, { color: feed?.color ?? palette.accent }]}>
          {(feed?.title ?? '阅读').toUpperCase()}
        </Text>
        <Text style={[styles.title, { color: palette.text }]}>{article.title}</Text>

        <View style={styles.byline}>
          {article.author ? (
            <>
              <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600' }}>
                {article.author}
              </Text>
              <Text style={{ color: palette.textFaint, fontSize: 12 }}>·</Text>
            </>
          ) : null}
          <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
            {fullDate(article.publishedAt)}
          </Text>
          <Text style={{ color: palette.textFaint, fontSize: 12 }}>·</Text>
          <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
            约 {readingMinutes(article.content || article.summary)} 分钟
          </Text>
        </View>

        {article.cover && !imgFailed ? (
          <Image
            source={{ uri: article.cover }}
            style={styles.hero}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <CoverFallback feed={feed} palette={palette} />
        )}

        <View style={styles.prose}>
          {paragraphs.length > 0 ? (
            paragraphs.map((p, index) => (
              <Text key={index} style={[styles.paragraph, { color: palette.text }]}>
                {p}
              </Text>
            ))
          ) : (
            <Text style={[styles.paragraph, { color: palette.textMuted }]}>
              这个源没有提供正文，点下方按钮阅读原文。
            </Text>
          )}
        </View>

        <Pressable
          onPress={() => Linking.openURL(article.link).catch(() => undefined)}
          style={({ pressed }) => [
            styles.openButton,
            { backgroundColor: palette.text, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={{ color: palette.bg, fontSize: 14, fontWeight: '750' }}>
            在浏览器中阅读原文 ↗
          </Text>
        </Pressable>

        <Text style={[styles.footnote, { color: palette.textFaint }]}>
          本文内容由订阅源提供，保存在本机阅读缓存中。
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
      <FeedAvatar feed={feed} size={22} />
      <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 12.5, fontWeight: '600' }}>
        {feed?.title ?? '文章'}
      </Text>
    </View>
  );
}

function CoverFallback({
  feed,
  palette,
}: {
  feed?: Feed;
  palette: ReturnType<typeof useStore>['palette'];
}) {
  const color = feed?.color ?? palette.accent;
  return (
    <View style={[styles.hero, styles.heroFallback, { backgroundColor: `${color}14` }]}>
      <View style={[styles.heroOrb, { backgroundColor: `${color}30` }]} />
      <View style={[styles.heroOrbSmall, { backgroundColor: `${color}22` }]} />
      <Text style={{ color, fontSize: 44, fontWeight: '800', letterSpacing: -2 }}>
        {(feed?.title ?? 'R').slice(0, 1)}
      </Text>
      <Text style={{ color, fontSize: 12, fontWeight: '700', letterSpacing: 1.4, opacity: 0.7 }}>
        {(feed?.title ?? '').toUpperCase()}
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
    paddingBottom: space.md,
    gap: space.md,
  },
  roundButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaSource: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    justifyContent: 'center',
  },
  kicker: {
    marginTop: space.lg,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  title: {
    marginTop: space.sm,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  byline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: space.md,
    flexWrap: 'wrap',
  },
  hero: {
    marginTop: space.xl,
    width: '100%',
    height: 190,
    borderRadius: radius.lg,
  },
  heroFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    right: -60,
    top: -70,
  },
  heroOrbSmall: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    left: -30,
    bottom: -40,
  },
  prose: {
    marginTop: space.xl,
    gap: space.lg,
  },
  paragraph: {
    fontSize: typeScale.body + 1,
    lineHeight: 28,
  },
  openButton: {
    marginTop: space.xl,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footnote: {
    marginTop: space.lg,
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
  },
});