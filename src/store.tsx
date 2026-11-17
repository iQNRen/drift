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
import { seedArticles, seedFeeds } from './data/seed';
import { fetchFeed, hostOf, normalizeFeedUrl } from './lib/rss';
import { loadState, saveState } from './lib/storage';
import { darkPalette, FEED_COLORS, lightPalette, type Palette, type ThemeMode } from './theme';
import type { AppState, Article, Feed } from './types';

type StoreValue = {
  ready: boolean;
  feeds: Feed[];
  articles: Article[];
  themeMode: ThemeMode;
  palette: Palette;
  isDark: boolean;
  refreshing: boolean;
  lastRefreshAt: number | null;
  addFeed: (url: string) => Promise<void>;
  removeFeed: (id: string) => void;
  refreshAll: () => Promise<void>;
  toggleRead: (id: string) => void;
  toggleStar: (id: string) => void;
  markAllRead: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  resetLocal: () => Promise<void>;
};

const StoreContext = createContext<StoreValue | null>(null);

function initialState(): AppState {
  return {
    feeds: seedFeeds,
    articles: seedArticles,
    themeMode: 'system',
    seededAt: Date.now(),
    lastRefreshAt: null,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const refreshingRef = useRef(false);

  useEffect(() => {
    let alive = true;
    loadState().then((stored) => {
      if (!alive) return;
      if (stored) {
        setState(stored);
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

  const isDark = state.themeMode === 'system' ? scheme === 'dark' : state.themeMode === 'dark';
  const palette = isDark ? darkPalette : lightPalette;

  const refreshAll = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);

    const current = stateRef.current;
    if (current.feeds.length === 0) {
      refreshingRef.current = false;
      setRefreshing(false);
      return;
    }

    const results = await Promise.all(
      current.feeds.map(async (feed) => {
        try {
          const parsed = await fetchFeed(feed.url);
          return { feed, parsed, error: null as string | null };
        } catch (err) {
          return { feed, parsed: null, error: err instanceof Error ? err.message : '抓取失败' };
        }
      })
    );

    const byId = new Map(results.map((r) => [r.feed.id, r]));
    const now = Date.now();

    setState((prev) => {
      const feeds = prev.feeds.map((feed) => {
        const hit = byId.get(feed.id);
        if (!hit) return feed;
        if (!hit.parsed) {
          return { ...feed, error: hit.error ?? '抓取失败' };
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

      const existingByLink = new Map(prev.articles.map((a) => [a.link, a]));
      const seenIds = new Set(prev.articles.map((a) => a.id));
      const incoming: Article[] = [];

      results.forEach((r) => {
        if (!r.parsed) return;
        r.parsed.items.forEach((item) => {
          const old = existingByLink.get(item.link);
          if (old) return;
          if (seenIds.has(item.id)) return;
          seenIds.add(item.id);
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

      return {
        ...prev,
        feeds,
        articles: [...incoming, ...prev.articles].sort((a, b) => b.publishedAt - a.publishedAt),
        lastRefreshAt: now,
      };
    });

    refreshingRef.current = false;
    setRefreshing(false);
  }, []);

  const addFeed = useCallback(async (input: string) => {
    const url = normalizeFeedUrl(input);
    if (!/^https?:\/\/.+/i.test(url)) {
      throw new Error('请输入完整的 RSS 地址，例如 https://sspai.com/feed');
    }
    const exists = stateRef.current.feeds.some(
      (f) => f.url.replace(/\/$/, '').toLowerCase() === url.replace(/\/$/, '').toLowerCase()
    );
    if (exists) throw new Error('这个订阅源已经在列表里了');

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
    }));
  }, []);

  const removeFeed = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.filter((f) => f.id !== id),
      articles: prev.articles.filter((a) => a.feedId !== id),
    }));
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
      themeMode: state.themeMode,
      palette,
      isDark,
      refreshing,
      lastRefreshAt: state.lastRefreshAt,
      addFeed,
      removeFeed,
      refreshAll,
      toggleRead,
      toggleStar,
      markAllRead,
      setThemeMode,
      resetLocal,
    }),
    [
      ready,
      state.feeds,
      state.articles,
      state.themeMode,
      state.lastRefreshAt,
      palette,
      isDark,
      refreshing,
      addFeed,
      removeFeed,
      refreshAll,
      toggleRead,
      toggleStar,
      markAllRead,
      setThemeMode,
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