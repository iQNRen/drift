import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { ActionSheet, type SheetState } from '../components/ActionSheet';
import { FeedAvatar } from '../components/FeedAvatar';
import { fullDate, readingMinutes } from '../lib/format';
import { extractKeyPoints } from '../lib/summarize';
import { isMostlyChinese, translateParagraphs, translateToChinese } from '../lib/translate';
import { startSpeaking, stopSpeaking } from '../lib/tts';
import { useStore } from '../store';
import { radius, readerFontSizes, space } from '../theme';
import type { Feed } from '../types';

const IMG_MARKER = /^\[img:([^\]]+)\]$/;

export function ArticleScreen({
  articleId,
  onClose,
}: {
  articleId: string;
  onClose: () => void;
}) {
  const { articles, feeds, palette, readerFont, toggleStar, addNote, showToast } = useStore();
  const insets = useSafeAreaInsets();
  const [imgFailed, setImgFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const [translation, setTranslation] = useState<{
    title: string;
    paragraphs: string[];
  } | null>(null);
  const [translating, setTranslating] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [noteSheet, setNoteSheet] = useState<SheetState | null>(null);

  // 卸载时停止朗读（换文章由 App 的 key=articleId 重挂载复位）
  useEffect(() => () => stopSpeaking(), []);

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
    // 图片标记不参与要点抽取
    const body = (article.content || article.summary).replace(/\[img:[^\]]+\]/g, ' ');
    if (body.replace(/\s/g, '').length < 120) return [];
    return extractKeyPoints(body, 3);
  }, [article]);

  // 中英对照：原文为主，译文按下标跟在对应段落后面（图片标记不显示译文）
  const blocks = useMemo(() => {
    return paragraphs
      .filter(Boolean)
      .map((p, index) => {
        const marker = IMG_MARKER.exec(p.trim());
        if (marker) return { kind: 'img' as const, url: marker[1] };
        return {
          kind: 'text' as const,
          text: p,
          translated: translation ? translation.paragraphs[index] : undefined,
        };
      });
  }, [paragraphs, translation]);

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

  const toggleTranslation = async () => {
    if (translation) {
      setTranslation(null);
      return;
    }
    if (translating) return;
    if (isMostlyChinese(`${article.title}\n${article.content || article.summary}`)) {
      showToast('这篇已经是中文，无需翻译');
      return;
    }
    setTranslating(true);
    try {
      const [title, body] = await Promise.all([
        translateToChinese(article.title),
        translateParagraphs(
          paragraphs.length > 0 ? paragraphs : [article.summary].filter(Boolean)
        ),
      ]);
      setTranslation({ title, paragraphs: body });
    } catch (error) {
      showToast(error instanceof Error ? error.message : '翻译失败，稍后再试');
    } finally {
      setTranslating(false);
    }
  };

  const toggleSpeaking = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    // 图片标记不朗读
    const body =
      (translation ? translation.paragraphs : paragraphs)
        .filter((p) => !IMG_MARKER.test(p.trim()))
        .join('\n\n') || article.summary;
    if (!body.trim()) {
      showToast('没有可朗读的内容');
      return;
    }
    startSpeaking(body, () => setSpeaking(false));
    setSpeaking(true);
  };

  const openNoteSheet = (sentence: string) => {
    setNoteSheet({
      type: 'prompt',
      title: '记一笔',
      initial: sentence,
      submitLabel: '保存',
      onSubmit: (value) => {
        if (!value.trim()) return;
        addNote(value.trim(), article, feed?.title ?? '文章');
        showToast('已保存到笔记');
      },
    });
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
            onPress={toggleSpeaking}
            accessibilityRole="button"
            accessibilityLabel={speaking ? '停止朗读' : '朗读文章'}
            hitSlop={10}
            style={({ pressed }) => [
              styles.roundButton,
              {
                backgroundColor: speaking ? palette.accentSoft : palette.surface,
                borderColor: speaking ? palette.accent : palette.border,
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            <Ionicons
              name={speaking ? 'stop' : 'volume-medium-outline'}
              size={17}
              color={speaking ? palette.accent : palette.text}
            />
          </Pressable>
          <Pressable
            onPress={toggleTranslation}
            accessibilityRole="button"
            accessibilityLabel={translation ? '显示原文' : '翻译为中文'}
            hitSlop={10}
            style={({ pressed }) => [
              styles.roundButton,
              {
                backgroundColor: translation ? palette.accentSoft : palette.surface,
                borderColor: translation ? palette.accent : palette.border,
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            {translating ? (
              <ActivityIndicator size="small" color={palette.accent} />
            ) : (
              <Ionicons
                name={translation ? 'language' : 'language-outline'}
                size={17}
                color={translation ? palette.accent : palette.text}
              />
            )}
          </Pressable>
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
        {translation ? (
          <Text
            style={[
              styles.titleTranslated,
              { color: palette.textMuted, fontSize: titleSize - 7, lineHeight: titleLine - 9 },
            ]}
          >
            {translation.title}
          </Text>
        ) : null}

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

        {translation ? (
          <Text style={[styles.translatedNote, { color: palette.textFaint }]}>
            中英对照 · 机器翻译可能有误差 · 点右上角语言图标返回原文
          </Text>
        ) : null}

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
          {blocks.length > 0 ? (
            blocks.map((block, index) =>
              block.kind === 'img' ? (
                <Image
                  key={index}
                  source={{ uri: block.url }}
                  style={[styles.inlineImage, { backgroundColor: palette.surfaceAlt }]}
                  resizeMode="cover"
                />
              ) : (
                <Pressable
                  key={index}
                  delayLongPress={350}
                  onLongPress={() => openNoteSheet(block.text)}
                  style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}
                >
                  <Text
                    style={[
                      styles.paragraph,
                      { color: palette.text, fontSize: font.body, lineHeight: font.line },
                    ]}
                  >
                    {block.text}
                  </Text>
                  {block.translated ? (
                    <Text
                      style={[
                        styles.paragraphTranslated,
                        {
                          color: palette.textMuted,
                          fontSize: font.body - 2,
                          lineHeight: font.line - 4,
                        },
                      ]}
                    >
                      {block.translated}
                    </Text>
                  ) : null}
                </Pressable>
              )
            )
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
          <Text style={{ color: palette.bg, fontSize: 13, fontWeight: '700' }}>阅读原文</Text>
          <Ionicons name="arrow-up-outline" size={13} color={palette.bg} />
        </Pressable>

        <Text style={[styles.footnote, { color: palette.textFaint }]}>
          由订阅源提供，保存在本机阅读缓存中 · 长按段落可记笔记
        </Text>
      </ScrollView>

      <ActionSheet sheet={noteSheet} onClose={() => setNoteSheet(null)} />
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
  titleTranslated: {
    marginTop: 6,
    fontWeight: '700',
    letterSpacing: -0.3,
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
  paragraphTranslated: {
    marginTop: space.xs,
    letterSpacing: 0.1,
  },
  inlineImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.md,
  },
  translatedNote: {
    marginTop: space.sm,
    fontSize: 10.5,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    marginTop: space.xl,
  },
  footnote: {
    marginTop: space.lg,
    fontSize: 10,
    lineHeight: 16,
    textAlign: 'center',
  },
});