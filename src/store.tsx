import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { DEFAULT_CATEGORIES, seedArticles, seedFeeds } from './data/seed';
import { configureAI } from './lib/ai';
import { t } from './lib/i18n';
import { fetchFeed, hostOf, normalizeFeedUrl } from './lib/rss';
import { parseOpml } from './lib/opml';
import { loadState, saveState } from './lib/storage';
import type { BackupPayload } from './lib/webdav-core';
import type { RemoteConfig } from './lib/remoteConfig';
import { darkPalette, FEED_COLORS, lightPalette, type Palette, type ThemeMode } from './theme';
import type { AiConfig, AppState, Article, Category, Feed, Note, ReaderFont } from './types';

const EMPTY_AI: AiConfig = { baseUrl: '', apiKey: '', model: '' };

function feedUrlKey(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

type StoreValue = {
  ready: boolean;
  feeds: Feed[];
  articles: Article[];
  categories: Category[];
  notes: Note[];
  autoHideTabBar: boolean;
  aiSummary: boolean;
  aiConfig: AiConfig;
  themeMode: ThemeMode;
  readerFont: ReaderFont;
  palette: Palette;
  isDark: boolean;
  remoteBrand: { name?: string; tagline?: string } | null;
  remoteFeatures: { showAgent?: boolean } | null;
  applyRemoteConfig: (cfg: RemoteConfig | null) => void;
  refreshing: boolean;
  lastRefreshAt: number | null;
  toast: { id: number; message: string } | null;
  addFeed: (url: string, categoryId?: string | null) => Promise<void>;
  importOpml: (xml: string) => { added: number; skipped: number };
  applyBackup: (payload: BackupPayload) => void;
  getSnapshot: () => BackupPayload;
  removeFeed: (id: string) => void;
  addCategory: (name: string, icon?: string) => string;
  renameCategory: (id: string, name: string) => void;
  removeCategory: (id: string) => void;
  setFeedCategory: (feedId: string, categoryId: string | null) => void;
  addNote: (text: string, article: Article, feedTitle: string) => void;
  removeNote: (id: string) => void;
  setAutoHideTabBar: (value: boolean) => void;
  setAiSummary: (value: boolean) => void;
  setAiConfig: (config: AiConfig) => void;
  refreshAll: () => Promise<void>;
  toggleRead: (id: string) => void;
  toggleStar: (id: string) => void;
  markAllRead: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setReaderFont: (font: ReaderFont) => void;
  showToast: (message: string) => void;
  resetLocal: () => Promise<void>;
};

const StoreContext = createContext<StoreValue | null>(null);

function initialState(): AppState {
  return {
    feeds: seedFeeds,
    articles: [...seedArticles].sort((a, b) => b.publishedAt - a.publishedAt),
    deletedFeedUrls: [],
    themeMode: 'system',
    readerFont: 'normal',
    seededAt: Date.now(),
    lastRefreshAt: null,
    categories: [...DEFAULT_CATEGORIES],
    notes: [],
    autoHideTabBar: true,
    aiSummary: false,
    aiConfig: EMPTY_AI,
    categoriesSeeded: true,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  // 服务器驱动 UI（运行时远程配置）：主题覆盖 + 品牌 + 功能开关
  const [themeOverrides, setThemeOverrides] = useState<Partial<Palette>>({});
  const [remoteBrand, setRemoteBrand] = useState<{ name?: string; tagline?: string } | null>(null);
  const [remoteFeatures, setRemoteFeatures] = useState<{ showAgent?: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  const refreshingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message });
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    let alive = true;
    loadState().then((stored) => {
      if (!alive) return;
      if (stored) {
        // 老数据一次性播种默认分类（参考 Folo：文章/视频/音频/社交），
        // 未分类的源归入「文章」；之后用户的调整不会被再次覆盖
        const needsSeed = !stored.categoriesSeeded && !(stored.categories?.length ?? 0);
        setState({
          ...stored,
          readerFont: stored.readerFont ?? 'normal',
          deletedFeedUrls: stored.deletedFeedUrls ?? [],
          categories: needsSeed ? [...DEFAULT_CATEGORIES] : (stored.categories ?? []),
          notes: stored.notes ?? [],
          autoHideTabBar: stored.autoHideTabBar ?? true,
          aiSummary: stored.aiSummary ?? false,
          aiConfig: stored.aiConfig ?? EMPTY_AI,
          // 标记为已评估：之后用户删光分类也不会再次播种
          categoriesSeeded: true,
          ...(needsSeed
            ? {
                feeds: (stored.feeds ?? []).map((f) =>
                  f.categoryId ? f : { ...f, categoryId: DEFAULT_CATEGORIES[0].id },
                ),
              }
            : {}),
        });
      } else {
        saveState(stateRef.current);
      }
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveState(state);
  }, [ready, state]);

  // 第三方 AI 配置变化时同步给 ai 模块，后续请求走用户配置的端点
  useEffect(() => {
    configureAI(state.aiConfig ?? null);
  }, [state.aiConfig]);

  const isDark = state.themeMode === 'system' ? scheme === 'dark' : state.themeMode === 'dark';
  const basePalette = isDark ? darkPalette : lightPalette;
  const palette =
    Object.keys(themeOverrides).length > 0
      ? { ...basePalette, ...themeOverrides }
      : basePalette;

  const refreshAll = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);

    const current = stateRef.current;
    if (current.feeds.length === 0) {
      refreshingRef.current = false;
      setRefreshing(false);
      showToast(t('store.noFeedsToast'));
      return;
    }

    type FetchResult = {
      feed: Feed;
      parsed: Awaited<ReturnType<typeof fetchFeed>> | null;
      error: string | null;
    };

    const results: FetchResult[] = [];
    for (let i = 0; i < current.feeds.length; i += 4) {
      const batch = current.feeds.slice(i, i + 4);
      const settled = await Promise.all(
        batch.map(async (feed): Promise<FetchResult> => {
          try {
            const parsed = await fetchFeed(feed.url);
            return { feed, parsed, error: null };
          } catch (err) {
            return {
              feed,
              parsed: null,
              error: err instanceof Error ? err.message : t('store.fetchFail'),
            };
          }
        })
      );
      results.push(...settled);
    }

    const byId = new Map(results.map((r) => [r.feed.id, r]));
    const now = Date.now();
    const existingLinks = new Set(current.articles.map((a) => a.link));
    const existingIds = new Set(current.articles.map((a) => a.id));
    const incoming: Article[] = [];

    results.forEach((r) => {
      if (!r.parsed) return;
      r.parsed.items.forEach((item) => {
        if (existingLinks.has(item.link) || existingIds.has(item.id)) return;
        existingLinks.add(item.link);
        existingIds.add(item.id);
        incoming.push({
          id: item.id,
          feedId: r.feed.id,
          title: item.title,
          link: item.link,
          summary: item.summary,
          content: item.content || item.summary,
          author: item.author,
          publishedAt: item.publishedAt,
          cover: item.cover,
          read: false,
          starred: false,
        });
      });
    });

    setState((prev) => {
      const feeds = prev.feeds.map((feed) => {
        const hit = byId.get(feed.id);
        if (!hit) return feed;
        if (!hit.parsed) {
          return { ...feed, error: hit.error ?? t('store.fetchFail') };
        }
        return {
          ...feed,
          title: hit.parsed.title || feed.title,
          siteUrl: hit.parsed.siteUrl || feed.siteUrl,
          description: hit.parsed.description || feed.description,
          lastFetchedAt: now,
          error: null,
        };
      });

      return {
        ...prev,
        feeds,
        articles: [...incoming, ...prev.articles].sort((a, b) => b.publishedAt - a.publishedAt),
        lastRefreshAt: now,
      };
    });

    const failed = results.filter((r) => !r.parsed).length;
    if (failed > 0) {
      showToast(
        incoming.length > 0
          ? t('store.syncFailSome', { failed, incoming: incoming.length })
          : t('store.syncFailAll', { failed })
      );
    } else if (incoming.length > 0) {
      showToast(t('store.syncDone', { n: incoming.length }));
    } else {
      showToast(t('store.upToDate'));
    }

    refreshingRef.current = false;
    setRefreshing(false);
  }, [showToast]);

  const addFeed = useCallback(async (input: string, categoryId?: string | null) => {
    const url = normalizeFeedUrl(input);
    if (!/^https?:\/\/.+/i.test(url)) {
      throw new Error(t('store.invalidUrl'));
    }
    const exists = stateRef.current.feeds.some(
      (f) => f.url.replace(/\/$/, '').toLowerCase() === url.replace(/\/$/, '').toLowerCase()
    );
    if (exists) throw new Error(t('store.duplicateFeed'));

    const parsed = await fetchFeed(url);
    const feed: Feed = {
      id: `feed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: parsed.title,
      url,
      siteUrl: parsed.siteUrl || url,
      description: parsed.description || hostOf(url),
      color: FEED_COLORS[stateRef.current.feeds.length % FEED_COLORS.length],
      addedAt: Date.now(),
      lastFetchedAt: Date.now(),
      error: null,
      categoryId: categoryId ?? null,
    };
    const newArticles: Article[] = parsed.items.map((item) => ({
      id: item.id,
      feedId: feed.id,
      title: item.title,
      link: item.link,
      summary: item.summary,
      content: item.content || item.summary,
      author: item.author,
      publishedAt: item.publishedAt,
      cover: item.cover,
      read: false,
      starred: false,
    }));

    setState((prev) => ({
      ...prev,
      feeds: [...prev.feeds, feed],
      articles: [...newArticles, ...prev.articles].sort((a, b) => b.publishedAt - a.publishedAt),
      deletedFeedUrls: prev.deletedFeedUrls.filter((u) => feedUrlKey(u) !== feedUrlKey(feed.url)),
    }));
  }, []);

  const removeFeed = useCallback((id: string) => {
    setState((prev) => {
      const removed = prev.feeds.find((feed) => feed.id === id);
      const removedKey = removed ? feedUrlKey(removed.url) : '';
      const hasTombstone =
        removedKey.length > 0 &&
        prev.deletedFeedUrls.some((url) => feedUrlKey(url) === removedKey);
      return {
        ...prev,
        feeds: prev.feeds.filter((feed) => feed.id !== id),
        articles: prev.articles.filter((article) => article.feedId !== id),
        deletedFeedUrls:
          removed && !hasTombstone ? [...prev.deletedFeedUrls, removed.url] : prev.deletedFeedUrls,
      };
    });
  }, []);

  const addCategory = useCallback((name: string, icon?: string) => {
    const trimmed = name.trim();
    const existing = stateRef.current.categories?.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) return existing.id;
    const category: Category = {
      id: `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      ...(icon ? { icon } : {}),
    };
    setState((prev) => ({
      ...prev,
      categories: [...(prev.categories ?? []), category],
    }));
    return category.id;
  }, []);

  const renameCategory = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      categories: (prev.categories ?? []).map((c) => (c.id === id ? { ...c, name: trimmed } : c)),
    }));
  }, []);

  const removeCategory = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      categories: (prev.categories ?? []).filter((c) => c.id !== id),
      feeds: prev.feeds.map((f) => (f.categoryId === id ? { ...f, categoryId: null } : f)),
    }));
  }, []);

  const setFeedCategory = useCallback((feedId: string, categoryId: string | null) => {
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.map((f) => (f.id === feedId ? { ...f, categoryId } : f)),
    }));
  }, []);

  const importOpml = useCallback((xml: string) => {
    const items = parseOpml(xml);
    const current = stateRef.current;
    const known = new Set(current.feeds.map((f) => f.url.replace(/\/+$/, '').toLowerCase()));
    const newFeeds: Feed[] = [];
    let skipped = 0;

    items.forEach((item, index) => {
      const url = normalizeFeedUrl(item.xmlUrl);
      if (!/^https?:\/\/.+/i.test(url)) {
        skipped += 1;
        return;
      }
      const key = url.replace(/\/+$/, '').toLowerCase();
      if (known.has(key)) {
        skipped += 1;
        return;
      }
      known.add(key);
      newFeeds.push({
        id: `feed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${index}`,
        title: item.title && item.title !== url ? item.title : hostOf(url) || url,
        url,
        siteUrl: item.htmlUrl || url,
        description: hostOf(url),
        color: FEED_COLORS[(current.feeds.length + newFeeds.length) % FEED_COLORS.length],
        addedAt: Date.now(),
        lastFetchedAt: null,
        error: null,
      });
    });

    if (newFeeds.length > 0) {
      setState((prev) => {
        const addedKeys = new Set(newFeeds.map((feed) => feedUrlKey(feed.url)));
        return {
          ...prev,
          feeds: [...prev.feeds, ...newFeeds],
          deletedFeedUrls: prev.deletedFeedUrls.filter((url) => !addedKeys.has(feedUrlKey(url))),
        };
      });
    }
    return { added: newFeeds.length, skipped };
  }, []);

  const applyBackup = useCallback((payload: BackupPayload) => {
    const feeds = payload.feeds.filter(
      (feed) => feed && typeof feed.id === 'string' && typeof feed.url === 'string'
    );
    const feedIds = new Set(feeds.map((feed) => feed.id));
    const articles = payload.articles
      .filter(
        (article) =>
          article &&
          typeof article.id === 'string' &&
          typeof article.title === 'string' &&
          feedIds.has(article.feedId)
      )
      .map((article) => ({
        ...article,
        read: Boolean(article.read),
        starred: Boolean(article.starred),
      }))
      .sort((a, b) => b.publishedAt - a.publishedAt);

    // 笔记按 id 合并，两端都保留，冲突取 createdAt 更新的
    const noteById = new Map<string, Note>();
    for (const note of [
      ...(stateRef.current.notes ?? []),
      ...(Array.isArray(payload.notes) ? payload.notes : []),
    ]) {
      const existing = noteById.get(note.id);
      if (!existing || (note.createdAt ?? 0) >= (existing.createdAt ?? 0)) {
        noteById.set(note.id, note);
      }
    }
    const notes = [...noteById.values()].sort((a, b) => b.createdAt - a.createdAt);

    setState((prev) => ({
      ...prev,
      feeds,
      articles,
      themeMode: payload.themeMode ?? prev.themeMode,
      readerFont: payload.readerFont ?? prev.readerFont,
      categories: Array.isArray(payload.categories) ? payload.categories : prev.categories ?? [],
      autoHideTabBar: payload.autoHideTabBar ?? prev.autoHideTabBar ?? true,
      aiSummary: payload.aiSummary ?? prev.aiSummary ?? false,
      aiConfig: payload.aiConfig ?? prev.aiConfig ?? EMPTY_AI,
      notes,
      deletedFeedUrls: Array.isArray(payload.deletedFeedUrls)
        ? payload.deletedFeedUrls
        : prev.deletedFeedUrls,
      lastRefreshAt: Date.now(),
    }));
  }, []);

  const getSnapshot = useCallback((): BackupPayload => {
    const current = stateRef.current;
    return {
      version: 1,
      app: 'drift',
      exportedAt: Date.now(),
      feeds: current.feeds,
      articles: current.articles,
      themeMode: current.themeMode,
      readerFont: current.readerFont,
      categories: current.categories ?? [],
      notes: current.notes ?? [],
      autoHideTabBar: current.autoHideTabBar ?? true,
      aiSummary: current.aiSummary ?? false,
      aiConfig: current.aiConfig ?? EMPTY_AI,
      deletedFeedUrls: current.deletedFeedUrls,
    };
  }, []);

  const toggleRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.id === id ? { ...a, read: !a.read } : a)),
    }));
  }, []);

  const toggleStar = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.id === id ? { ...a, starred: !a.starred } : a)),
    }));
  }, []);

  const markAllRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.read ? a : { ...a, read: true })),
    }));
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setState((prev) => ({ ...prev, themeMode: mode }));
  }, []);

  const setReaderFont = useCallback((font: ReaderFont) => {
    setState((prev) => ({ ...prev, readerFont: font }));
  }, []);

  const applyRemoteConfig = useCallback((cfg: RemoteConfig | null) => {
    setThemeOverrides(cfg?.palette ?? {});
    setRemoteBrand(cfg?.brand ?? null);
    setRemoteFeatures(cfg?.features ?? null);
  }, []);

  const addNote = useCallback((text: string, article: Article, feedTitle: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const note: Note = {
      id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      articleId: article.id,
      articleTitle: article.title,
      feedTitle,
      text: trimmed,
      createdAt: Date.now(),
    };
    setState((prev) => ({ ...prev, notes: [note, ...(prev.notes ?? [])] }));
  }, []);

  const removeNote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: (prev.notes ?? []).filter((note) => note.id !== id),
    }));
  }, []);

  const setAutoHideTabBar = useCallback((value: boolean) => {
    setState((prev) => ({ ...prev, autoHideTabBar: value }));
  }, []);

  const setAiSummary = useCallback((value: boolean) => {
    setState((prev) => ({ ...prev, aiSummary: value }));
  }, []);

  const setAiConfig = useCallback((config: AiConfig) => {
    setState((prev) => ({ ...prev, aiConfig: config }));
  }, []);

  const resetLocal = useCallback(async () => {
    const fresh = initialState();
    setState(fresh);
    await saveState(fresh);
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      feeds: state.feeds,
      articles: state.articles,
      categories: state.categories ?? [],
      notes: state.notes ?? [],
      autoHideTabBar: state.autoHideTabBar ?? true,
      aiSummary: state.aiSummary ?? false,
      aiConfig: state.aiConfig ?? EMPTY_AI,
      themeMode: state.themeMode,
      readerFont: state.readerFont,
      palette,
      isDark,
      remoteBrand,
      remoteFeatures,
      applyRemoteConfig,
      refreshing,
      lastRefreshAt: state.lastRefreshAt,
      toast,
      addFeed,
      importOpml,
      applyBackup,
      getSnapshot,
      removeFeed,
      addCategory,
      renameCategory,
      removeCategory,
      setFeedCategory,
      addNote,
      removeNote,
      setAutoHideTabBar,
      setAiSummary,
      setAiConfig,
      refreshAll,
      toggleRead,
      toggleStar,
      markAllRead,
      setThemeMode,
      setReaderFont,
      showToast,
      resetLocal,
    }),
    [
      ready,
      state.feeds,
      state.articles,
      state.categories,
      state.notes,
      state.autoHideTabBar,
      state.aiSummary,
      state.aiConfig,
      state.themeMode,
      addNote,
      removeNote,
      setAutoHideTabBar,
      setAiSummary,
      setAiConfig,
      state.readerFont,
      state.lastRefreshAt,
      palette,
      isDark,
      remoteBrand,
      remoteFeatures,
      applyRemoteConfig,
      refreshing,
      toast,
      addFeed,
      importOpml,
      applyBackup,
      getSnapshot,
      removeFeed,
      addCategory,
      renameCategory,
      removeCategory,
      setFeedCategory,
      refreshAll,
      toggleRead,
      toggleStar,
      markAllRead,
      setThemeMode,
      setReaderFont,
      showToast,
      resetLocal,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore 必须在 StoreProvider 内使用');
  return ctx;
}