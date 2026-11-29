import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionSheet, type SheetState } from '../components/ActionSheet';
import { FeedAvatar } from '../components/FeedAvatar';
import { MediaBlock } from '../components/MediaBlock';
import { ReaderWeb } from '../components/ReaderWeb';
import { Tip } from '../components/Tip';
import { aiAsk, aiSummarize } from '../lib/ai';
import { fullDate, readingMinutes } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { extractKeyPoints } from '../lib/summarize';
import { isMostlyChinese, translateParagraphs, translateToChinese } from '../lib/translate';
import { startSpeaking, stopSpeaking } from '../lib/tts';
import { useStore } from '../store';
import { radius, readerFontSizes, space } from '../theme';
import type { Feed } from '../types';

const IMG_MARKER = /^\[img:([^\]]+)\]$/;
const VIDEO_MARKER = /^\[video:([^\]]+)\]$/;
const IFRAME_MARKER = /^\[iframe:([^\]]+)\]$/;

/** 行内链接标记拆分：[link:url|文字] → 文本段 + 链接段 */
function splitInline(text: string): { type: 'text' | 'link'; value: string; url?: string }[] {
  const parts: { type: 'text' | 'link'; value: string; url?: string }[] = [];
  const re = /\[link:([^|\]]+)\|([\s\S]+?)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ type: 'text', value: text.slice(last, m.index) });
    parts.push({ type: 'link', value: m[2], url: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
  return parts;
}

/** 询问 AI 的一次问答（对话形式可追问） */
type AskTurn = { id: number; question: string; answer: string };

export function ArticleScreen({
  articleId,
  onClose,
}: {
  articleId: string;
  onClose: () => void;
}) {
  const {
    articles,
    feeds,
    notes,
    palette,
    readerFont,
    toggleStar,
    addNote,
    setArticleProgress,
    aiSummary,
    showToast,
  } = useStore();
  const { t } = useI18n();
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
  const [speechRate, setSpeechRate] = useState(1);
  const [noteSheet, setNoteSheet] = useState<SheetState | null>(null);
  // AI 总结：开启后要点由 AI 生成，失败回退本地
  const [aiPoints, setAiPoints] = useState<string[] | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFailed, setAiFailed] = useState(false);
  const aiCacheRef = useRef(new Map<string, string[]>());
  // 询问 AI（对话形式，可追问）
  const [askResult, setAskResult] = useState<{
    mode: 'ask' | 'translate';
    turns: AskTurn[];
  } | null>(null);
  const [asking, setAsking] = useState(false);
  const [askInput, setAskInput] = useState('');
  const turnIdRef = useRef(0);
  // web 端选中文字 → 记笔记
  const [selectedText, setSelectedText] = useState<string | null>(null);
  // 记笔记浮动按钮的定位锚点（选区下方，视口坐标）
  const [selAnchor, setSelAnchor] = useState<{ x: number; y: number } | null>(null);
  // 记笔记浮动按钮的 DOM 引用：点击按钮本身松手时会清空浏览器选区，
  // 需在 mouseup 监听里跳过按钮上的事件，避免把 selectedText 置空导致保存读不到文字
  const selectionBarRef = useRef<ViewInstance | null>(null);
  // App 内阅读原文（原生 WebView 弹层）
  const [webOpen, setWebOpen] = useState<string | null>(null);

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

  // AI 总结：开启时异步请求，按文章缓存；失败标记后回退本地要点
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 重置/回填要点为同步初始化，无外部订阅 */
    if (!aiSummary || !article) {
      setAiPoints(null);
      setAiFailed(false);
      setAiLoading(false);
      return;
    }
    const cached = aiCacheRef.current.get(article.id);
    if (cached) {
      setAiPoints(cached);
      setAiFailed(false);
      setAiLoading(false);
      return;
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    let alive = true;
    setAiLoading(true);
    setAiFailed(false);
    aiSummarize(article.title, article.content || article.summary)
      .then((points) => {
        if (!alive) return;
        aiCacheRef.current.set(article.id, points);
        setAiPoints(points);
      })
      .catch(() => {
        if (alive) setAiFailed(true);
      })
      .finally(() => {
        if (alive) setAiLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [aiSummary, article?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // web 端监听鼠标抬起，捕获用户选中的文字用于记笔记
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMouseUp = (event: MouseEvent) => {
      // 点击「记下这段话」按钮时，按钮自身的 mousedown 会清空浏览器选区，
      // 若此时把 selectedText 置空，按钮会卸载、保存逻辑读不到文字。
      // 跳过按钮上的 mouseup，保留已捕获的文字。
      const target = event.target as HTMLElement | null;
      const bar = selectionBarRef.current as unknown as HTMLElement | null;
      if (bar && target && bar.contains(target)) return;
      const selection = window.getSelection?.();
      const text = selection?.toString().trim() ?? '';
      if (text.length > 0 && selection && selection.rangeCount > 0) {
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        // 按钮出现在选区正下方，靠近文字；左右/上下夹紧避免超出屏幕
        const left = Math.max(12, Math.min(rect.left, vw - 260));
        const top = Math.min(rect.bottom + 8, vh - 56);
        setSelectedText(text);
        setSelAnchor({ x: left, y: top });
      } else {
        setSelectedText(null);
        setSelAnchor(null);
      }
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, []);

  // 中英对照：原文为主，译文按下标跟在对应段落后面（图片/视频标记不显示译文）
  const blocks = useMemo(() => {
    return paragraphs
      .filter(Boolean)
      .map((p, index) => {
        const marker = IMG_MARKER.exec(p.trim());
        if (marker) return { kind: 'img' as const, url: marker[1] };
        const video = VIDEO_MARKER.exec(p.trim());
        if (video) return { kind: 'video' as const, url: video[1] };
        const frame = IFRAME_MARKER.exec(p.trim());
        if (frame) return { kind: 'iframe' as const, url: frame[1] };
        return {
          kind: 'text' as const,
          text: p,
          translated: translation ? translation.paragraphs[index] : undefined,
        };
      });
  }, [paragraphs, translation]);

  // 已记笔记的句子：正文中用强调色下划线标出，方便回看
  const articleNotes = useMemo(
    () => notes.filter((n) => n.articleId === articleId),
    [notes, articleId]
  );
  const noteHit = useCallback(
    (text: string) =>
      articleNotes.find((n) => {
        const marked = n.text.trim();
        // 至少 8 个字才匹配，避免短句误标
        return marked.length >= 8 && text.includes(marked);
      }),
    [articleNotes]
  );

  // 屏幕左缘右滑返回上一级（iOS 风格边缘手势）。
  // 只认从左边缘开始的水平右滑，避免与 web 端选中文字的水平拖拽冲突。
  const backPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          g.x0 < 80 && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (g.dx > 80) onClose();
        },
      }),
    [onClose]
  );

  // 阅读进度：离开文章时保存，重开时恢复滚动位置
  const savedProgressRef = useRef(article?.readProgress ?? 0);
  const restoreRef = useRef(article?.readProgress ?? 0);
  const restoreDoneRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  if (!article) return null;

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const max = contentSize.height - layoutMeasurement.height;
    const next = max > 0 ? Math.min(1, Math.max(0, contentOffset.y / max)) : 0;
    if (Math.abs(next - progressRef.current) > 0.015 || next === 1) {
      progressRef.current = next;
      setProgress(next);
    }
    // 每 10% 落一次盘，供下次恢复
    if (Math.abs(next - savedProgressRef.current) > 0.1 || next >= 0.99) {
      savedProgressRef.current = next;
      setArticleProgress(article.id, next);
    }
  };

  const openOriginal = () => {
    // Web：无 App 内 WebView（无 web 入口），保持系统跳转
    if (Platform.OS === 'web') {
      Linking.openURL(article.link).catch(() => showToast(t('article.openFailed')));
      return;
    }
    // 原生：App 内 WebView 打开原文，不跳外部浏览器
    setWebOpen(article.link);
  };

  const shareArticle = () => {
    Share.share({
      title: article.title,
      message: `${article.title}\n${article.link}`,
    }).catch(() => showToast(t('article.shareFailed')));
  };

  const toggleTranslation = async () => {
    if (translation) {
      setTranslation(null);
      return;
    }
    if (translating) return;
    if (isMostlyChinese(`${article.title}\n${article.content || article.summary}`)) {
      showToast(t('article.alreadyChinese'));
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
      showToast(error instanceof Error ? error.message : t('article.translateFailed'));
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
      showToast(t('article.nothingToRead'));
      return;
    }
    startSpeaking(body, { rate: speechRate, onDone: () => setSpeaking(false) });
    setSpeaking(true);
  };

  const SPEECH_RATES = [0.8, 1, 1.2];
  const cycleSpeechRate = () => {
    const next = SPEECH_RATES[(SPEECH_RATES.indexOf(speechRate) + 1) % SPEECH_RATES.length];
    setSpeechRate(next);
    if (!speaking) return;
    // 朗读中换速：用当前文本重启
    const body =
      (translation ? translation.paragraphs : paragraphs)
        .filter((p) => !IMG_MARKER.test(p.trim()))
        .join('\n\n') || article.summary;
    stopSpeaking();
    startSpeaking(body, { rate: next, onDone: () => setSpeaking(false) });
    setSpeaking(true);
  };

  const openNoteSheet = (sentence: string) => {
    setNoteSheet({
      type: 'prompt',
      title: t('article.notePromptTitle'),
      initial: sentence,
      submitLabel: t('common.save'),
      onSubmit: (value) => {
        if (!value.trim()) return;
        addNote(value.trim(), article, feed?.title ?? t('article.articleFallback'));
        showToast(t('article.noteSaved'));
      },
    });
  };

  // 段落正文：引用段用引用样式；含 [link:...] 的拆成可点击链接；
  // 命中已记笔记的句子时拆成 [前缀, 下划线标注, 后缀]（与链接共存时优先链接）
  const renderParagraphBody = (text: string) => {
    const baseStyle = [
      styles.paragraph,
      { color: palette.text, fontSize: font.body, lineHeight: font.line },
    ];
    if (text.startsWith('❝ ')) {
      return (
        <Text style={[...baseStyle, styles.quoteText]}>{text}</Text>
      );
    }
    const segments = splitInline(text);
    const hasLink = segments.some((seg) => seg.type === 'link');
    if (hasLink) {
      return (
        <Text style={baseStyle}>
          {segments.map((seg, i) =>
            seg.type === 'link' ? (
              <Text
                key={i}
                onPress={() => openUrl(seg.url)}
                style={{ color: palette.accent, textDecorationLine: 'underline' }}
              >
                {seg.value}
              </Text>
            ) : (
              <Text key={i}>{seg.value}</Text>
            )
          )}
        </Text>
      );
    }
    const hit = noteHit(text);
    const marked = hit ? hit.text.trim() : '';
    const idx = marked ? text.indexOf(marked) : -1;
    if (idx < 0) {
      return <Text style={baseStyle}>{text}</Text>;
    }
    return (
      <Text style={baseStyle}>
        {text.slice(0, idx)}
        <Text style={[styles.markedText, { color: palette.accent }]}>{marked}</Text>
        {text.slice(idx + marked.length)}
      </Text>
    );
  };

  const openUrl = (url?: string) => {
    if (!url) return;
    Linking.openURL(url).catch(() => showToast(t('article.openFailed')));
  };

  const openAsk = () => {
    setAskInput('');
    setAskResult({ mode: 'ask', turns: [] });
  };

  const runAsk = async (question: string) => {
    const id = ++turnIdRef.current;
    setAsking(true);
    setAskResult((prev) => ({
      mode: 'ask',
      turns: [...(prev?.mode === 'ask' ? prev.turns : []), { id, question, answer: '' }],
    }));
    try {
      const answer = await aiAsk(question, article.title, article.content || article.summary);
      setAskResult((prev) =>
        prev
          ? { mode: 'ask', turns: prev.turns.map((t) => (t.id === id ? { ...t, answer } : t)) }
          : prev
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : t('article.aiUnavailable');
      setAskResult((prev) =>
        prev
          ? {
              mode: 'ask',
              turns: prev.turns.map((t) => (t.id === id ? { ...t, answer: `⚠️ ${msg}` } : t)),
            }
          : prev
      );
    } finally {
      setAsking(false);
    }
  };

  const sendAsk = () => {
    const q = askInput.trim();
    if (!q || asking) return;
    setAskInput('');
    runAsk(q);
  };

  const clearSelection = () => {
    setSelectedText(null);
    setSelAnchor(null);
    if (Platform.OS === 'web') window.getSelection?.()?.removeAllRanges?.();
  };

  const saveSelection = () => {
    if (!selectedText) return;
    addNote(selectedText, article, feed?.title ?? t('article.articleFallback'));
    showToast(t('article.noteSaved'));
    clearSelection();
  };

  const askSelection = () => {
    if (!selectedText) return;
    const text = selectedText;
    clearSelection();
    runAsk(text);
  };

  const translateSelection = async () => {
    if (!selectedText) return;
    const text = selectedText;
    clearSelection();
    try {
      const out = await translateToChinese(text);
      const id = ++turnIdRef.current;
      setAskResult({ mode: 'translate', turns: [{ id, question: text, answer: out }] });
    } catch (error) {
      showToast(error instanceof Error ? error.message : t('article.translateFailed'));
    }
  };

  // AI 要点展示：开启且成功 → AI 生成；否则回退本地
  const useAi = aiSummary && !aiFailed && aiPoints;
  const displayPoints = useAi ? aiPoints : keyPoints;
  const summaryBadge = useAi ? t('article.aiGenerated') : t('article.aiLocal');
  const summaryVisible = displayPoints.length >= 2 || (aiSummary && aiLoading);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]} {...backPan.panHandlers}>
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
          <Tip label={speaking ? t('article.stopListen') : t('article.listen')}>
            <Pressable
              onPress={toggleSpeaking}
              accessibilityRole="button"
              accessibilityLabel={speaking ? t('article.stopListen') : t('article.listen')}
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
          </Tip>
          {speaking ? (
            <Tip label={t('article.speechRate')}>
              <Pressable
                onPress={cycleSpeechRate}
                accessibilityRole="button"
                accessibilityLabel={t('article.speechRate')}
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
                <Text style={{ color: palette.accent, fontSize: 10, fontWeight: '800' }}>
                  {speechRate}×
                </Text>
              </Pressable>
            </Tip>
          ) : null}
          <Tip label={translation ? t('article.original') : t('article.translate')}>
            <Pressable
              onPress={toggleTranslation}
              accessibilityRole="button"
              accessibilityLabel={translation ? t('article.original') : t('article.translate')}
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
          </Tip>
          <Tip label={t('article.share')}>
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
          </Tip>
          <Tip label={article.starred ? t('article.unstarred') : t('article.starred')}>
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
          </Tip>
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
        ref={scrollRef}
        contentContainerStyle={{
          paddingHorizontal: space.xl,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={24}
        onContentSizeChange={(_w, h) => {
          if (!restoreDoneRef.current && restoreRef.current > 0.05 && restoreRef.current < 0.95 && h > 0) {
            restoreDoneRef.current = true;
            scrollRef.current?.scrollTo({ y: restoreRef.current * h - 80, animated: false });
          }
        }}
      >
        <View style={styles.kickerRow}>
          <View style={[styles.kickerDot, { backgroundColor: feed?.color ?? palette.accent }]} />
          <Text style={[styles.kicker, { color: palette.textMuted }]}>
            {(feed?.title ?? t('article.kickerFallback')).toUpperCase()}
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
            {t('article.minutes', { n: readingMinutes(article.content || article.summary) })}
          </Text>
          <Pressable
            onPress={openAsk}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('article.aiAsk')}
            style={({ pressed }) => [styles.bylineAsk, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="sparkles-outline" size={11} color={palette.accent} />
            <Text style={[styles.bylineAskText, { color: palette.accent }]}>
              {t('article.aiAsk')}
            </Text>
          </Pressable>
        </View>

        {translation ? (
          <Text style={[styles.translatedNote, { color: palette.textFaint }]}>
            {t('article.translatedNote')}
          </Text>
        ) : null}

        {article.cover && !imgFailed ? (
          <Image
            source={{ uri: article.cover }}
            style={[styles.hero, { backgroundColor: palette.surfaceAlt }]}
            onError={() => setImgFailed(true)}
          />
        ) : null}

        {summaryVisible ? (
          <View
            style={[
              styles.keyCard,
              { backgroundColor: palette.surface, borderLeftColor: palette.accent },
            ]}
          >
            <View style={styles.keyHeader}>
              <Text style={[styles.keyTitle, { color: palette.accent }]}>
                {t('article.keyPoints')}
              </Text>
              <View style={styles.keyHeaderRight}>
                <Pressable
                  onPress={openAsk}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.askButton,
                    { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Ionicons name="sparkles-outline" size={11} color={palette.accent} />
                  <Text style={[styles.askText, { color: palette.accent }]}>
                    {t('article.aiAsk')}
                  </Text>
                </Pressable>
                <Text style={[styles.keyBadge, { color: palette.textFaint }]}>{summaryBadge}</Text>
              </View>
            </View>
            {aiSummary && aiLoading && !useAi ? (
              <View style={styles.keyLoading}>
                <ActivityIndicator size="small" color={palette.accent} />
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {t('article.aiGenerating')}
                </Text>
              </View>
            ) : (
              displayPoints.map((point, index) => (
                <View key={index} style={styles.keyRow}>
                  <Text style={[styles.keyIndex, { color: palette.accent }]}>{index + 1}</Text>
                  <Text style={[styles.keyText, { color: palette.text }]}>{point}</Text>
                </View>
              ))
            )}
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
              ) : block.kind === 'video' || block.kind === 'iframe' ? (
                <MediaBlock key={index} kind={block.kind} url={block.url} palette={palette} />
                ) : (
                <Pressable
                  key={index}
                  delayLongPress={350}
                  onLongPress={() => openNoteSheet(block.text)}
                >
                  {renderParagraphBody(block.text)}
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
              {t('article.noBody')}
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
          <Text style={{ color: palette.bg, fontSize: 13, fontWeight: '700' }}>
            {t('article.readOriginal')}
          </Text>
          <Ionicons name="arrow-up-outline" size={13} color={palette.bg} />
        </Pressable>

        <Text style={[styles.footnote, { color: palette.textFaint }]}>
          {t('article.footnote')}
        </Text>
      </ScrollView>

      {/* web 选中文字 → 浮动操作：记笔记 / 问 AI / 翻译（选区下方） */}
      {selectedText && selAnchor ? (
        <View
          ref={selectionBarRef}
          style={[
            styles.selectionBar,
            {
              backgroundColor: palette.text,
              left: selAnchor.x,
              top: selAnchor.y,
            },
          ]}
        >
          <SelectionAction
            icon="bookmark"
            label={t('article.noteThis')}
            onPress={saveSelection}
            palette={palette}
          />
          <View style={[styles.selectionDivider, { backgroundColor: palette.bg }]} />
          <SelectionAction
            icon="sparkles"
            label={t('article.askAi')}
            onPress={askSelection}
            palette={palette}
          />
          <View style={[styles.selectionDivider, { backgroundColor: palette.bg }]} />
          <SelectionAction
            icon="language"
            label={t('article.translate')}
            onPress={translateSelection}
            palette={palette}
          />
        </View>
      ) : null}

      <ActionSheet sheet={noteSheet} onClose={() => setNoteSheet(null)} />

      {/* 询问 AI（对话可追问）/ 翻译结果：点击外部自动关闭 */}
      <Modal visible={Boolean(askResult)} transparent animationType="slide" onRequestClose={() => setAskResult(null)}>
        <Pressable
          style={[styles.askBackdrop, { backgroundColor: 'rgba(0,0,0,0.4)' }]}
          onPress={() => setAskResult(null)}
        >
          <Pressable
            style={[
              styles.askPanel,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: insets.bottom + space.lg,
              },
            ]}
            onPress={() => undefined}
          >
            <View style={styles.askPanelHead}>
              <View style={styles.askPanelTitleWrap}>
                <Ionicons name="sparkles" size={14} color={palette.accent} />
                <Text style={[styles.askPanelTitle, { color: palette.text }]}>
                  {askResult?.mode === 'translate' ? t('article.translate') : t('article.aiAskTitle')}
                </Text>
              </View>
              <Pressable
                onPress={() => setAskResult(null)}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.askClose,
                  { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Ionicons name="close" size={15} color={palette.textMuted} />
              </Pressable>
            </View>

            {askResult?.mode === 'translate' ? (
              <Text style={[styles.askAnswer, { color: palette.text }]}>
                {askResult.turns[0]?.answer || t('article.aiNoReply')}
              </Text>
            ) : (
              <>
                <ScrollView
                  style={styles.askBody}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {askResult && askResult.turns.length > 0 ? (
                    askResult.turns.map((turn) => (
                      <View key={turn.id} style={styles.askTurn}>
                        <View style={[styles.askTurnQ, { backgroundColor: palette.accentSoft }]}>
                          <Text style={[styles.askTurnQText, { color: palette.accent }]}>
                            {turn.question}
                          </Text>
                        </View>
                        {turn.answer ? (
                          <Text style={[styles.askAnswer, { color: palette.text }]}>
                            {turn.answer}
                          </Text>
                        ) : null}
                      </View>
                    ))
                  ) : (
                    <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 18 }}>
                      {t('article.aiAskHint')}
                    </Text>
                  )}
                  {asking ? (
                    <View style={styles.keyLoading}>
                      <ActivityIndicator size="small" color={palette.accent} />
                      <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                        {t('article.aiAskReply')}
                      </Text>
                    </View>
                  ) : null}
                </ScrollView>
                <View style={[styles.askInputRow, { borderColor: palette.border }]}>
                  <TextInput
                    value={askInput}
                    onChangeText={setAskInput}
                    placeholder={t('article.aiAskPlaceholder')}
                    placeholderTextColor={palette.textFaint}
                    style={[styles.askInput, { color: palette.text }]}
                    multiline
                    onSubmitEditing={sendAsk}
                    returnKeyType="send"
                  />
                  <Pressable
                    onPress={sendAsk}
                    disabled={asking || !askInput.trim()}
                    style={({ pressed }) => [
                      styles.askSend,
                      {
                        backgroundColor: asking || !askInput.trim() ? palette.surfaceAlt : palette.accent,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="arrow-up" size={16} color={palette.bg} />
                  </Pressable>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
      <ReaderWeb url={webOpen} onClose={() => setWebOpen(null)} />
    </View>
  );
}

function SelectionAction({
  icon,
  label,
  onPress,
  palette,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  palette: ReturnType<typeof useStore>['palette'];
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.selectionAction, { opacity: pressed ? 0.75 : 1 }]}
    >
      <Ionicons name={icon} size={13} color={palette.bg} />
      <Text style={{ color: palette.bg, fontSize: 12.5, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function MetaSource({
  feed,
  palette,
}: {
  feed?: Feed;
  palette: ReturnType<typeof useStore>['palette'];
}) {
  const { t } = useI18n();
  return (
    <View style={styles.metaSource}>
      <FeedAvatar feed={feed} size={20} />
      <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 12, fontWeight: '600' }}>
        {feed?.title ?? t('article.articleFallback')}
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
  bylineAsk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 'auto',
    paddingLeft: 6,
  },
  bylineAskText: {
    fontSize: 11.5,
    fontWeight: '700',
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
  keyHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  askButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    height: 22,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  askText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  keyLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  selectionBar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 6,
    borderRadius: 19,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  selectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 38,
  },
  selectionDivider: {
    width: StyleSheet.hairlineWidth,
    height: 18,
    opacity: 0.3,
  },
  askBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  askPanel: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    maxHeight: '70%',
  },
  askPanelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  askPanelTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  askPanelTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  askClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askQuestion: {
    marginTop: space.sm,
    fontSize: 12,
    lineHeight: 18,
  },
  askBody: {
    marginTop: space.md,
  },
  askAnswer: {
    fontSize: 14,
    lineHeight: 22,
    paddingBottom: space.sm,
  },
  askTurn: {
    gap: space.sm,
    marginBottom: space.md,
  },
  askTurnQ: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderTopLeftRadius: 4,
  },
  askTurnQText: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  askInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.sm,
    marginTop: space.xs,
  },
  askInput: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    maxHeight: 88,
    paddingVertical: 6,
  },
  askSend: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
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
  markedText: {
    textDecorationLine: 'underline',
  },
  quoteText: {
    borderLeftWidth: 2,
    paddingLeft: 10,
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