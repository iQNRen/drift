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
import { DEFAULT_CATEGORIES } from './data/seed';
import { configureAI } from './lib/ai';
import { sendToAll, testChannel } from './lib/channels';
import { collectTodayGroups, generateDaily, todayKey } from './lib/daily';
import { makeNotification } from './lib/notify';
import { t } from './lib/i18n';
import { fetchFeed, hostOf, normalizeFeedUrl } from './lib/rss';
import { parseOpml } from './lib/opml';
import { loadState, saveState } from './lib/storage';
import type { MigratePayload } from './lib/migrate';
import type { BackupPayload } from './lib/webdav-core';
import type { RemoteConfig } from './lib/remoteConfig';
import {
  accentTextOn,
  darkPalette,
  FEED_COLORS,
  isValidHex,
  lightPalette,
  type Palette,
  type ThemeMode,
} from './theme';
import type { AiConfig, AgentChatMsg, AgentChatSession, AppNotification, AppState, Article, Avatar, Category, CategoryGroup, Collection, DailyReport, Feed, Note, NotifyChannel, NotifyChannelConfig, Plugin, ReaderFont, TrashItem, UsageStat } from './types';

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
  /** 当前自定义强调色，null = 跟随主题 */
  accentColor: string | null;
  searchHistory: string[];
  avatar: Avatar | null;
  userName: string | null;
  dailyReports: DailyReport[];
  notifications: AppNotification[];
  plugins: Plugin[];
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
  applyMigrate: (payload: MigratePayload) => void;
  getSnapshot: () => BackupPayload;
  removeFeed: (id: string) => void;
  renameFeed: (id: string, title: string) => void;
  updateFeed: (id: string, patch: { title?: string; url?: string }) => void;
  addCategory: (name: string, icon?: string) => string;
  renameCategory: (id: string, name: string) => void;
  removeCategory: (id: string) => void;
  moveCategory: (id: string, direction: -1 | 1) => void;
  setFeedCategory: (feedId: string, categoryId: string | null) => void;
  setFeedsCategory: (feedIds: string[], categoryId: string | null) => void;
  setFeedPinned: (feedId: string, pinned: boolean) => void;
  /** 分类组（大类）：把多个分类归拢管理 */
  categoryGroups: CategoryGroup[];
  addCategoryGroup: (name: string) => string;
  renameCategoryGroup: (id: string, name: string) => void;
  removeCategoryGroup: (id: string) => void;
  setCategoryGroup: (categoryId: string, groupId: string | null) => void;
  addNote: (text: string, article: Article, feedTitle: string) => void;
  removeNote: (id: string) => void;
  toggleArchiveArticle: (id: string) => void;
  toggleArchiveNote: (id: string) => void;
  setNoteCategory: (id: string, categoryId: string | null) => void;
  addNoteCategory: (name: string) => string;
  removeNoteCategory: (id: string) => void;
  noteCategories: Category[];
  /** 自定义列表（收藏集） */
  collections: Collection[];
  addCollection: (name: string, feedIds?: string[]) => string;
  renameCollection: (id: string, name: string) => void;
  removeCollection: (id: string) => void;
  toggleFeedInCollection: (collectionId: string, feedId: string) => void;
  addFeedsToCollection: (collectionId: string, feedIds: string[]) => void;
  trash: TrashItem[];
  moveArticleToTrash: (id: string) => void;
  removeNoteToTrash: (id: string) => void;
  restoreTrash: (id: string) => void;
  purgeTrash: (id: string) => void;
  clearTrash: () => void;
  usageStats: UsageStat[];
  recordActiveMs: (ms: number) => void;
  recordArticleRead: () => void;
  recordRefresh: () => void;
  setAutoHideTabBar: (value: boolean) => void;
  setAccentColor: (hex: string | null) => void;
  setArticleProgress: (id: string, progress: number) => void;
  setAvatar: (avatar: Avatar | null) => void;
  setUserName: (name: string | null) => void;
  addSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  setAiSummary: (value: boolean) => void;
  setAiConfig: (config: AiConfig) => void;
  refreshAll: () => Promise<void>;
  toggleRead: (id: string) => void;
  /** 打开文章：置已读并记录 readAt（幂等，供画像/协同过滤时间加权） */
  markArticleRead: (id: string) => void;
  toggleStar: (id: string) => void;
  markAllRead: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setReaderFont: (font: ReaderFont) => void;
  generateDailyNow: () => Promise<DailyReport | null>;
  maybeGenerateDaily: () => Promise<DailyReport | null>;
  pushNotification: (n: AppNotification) => void;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  addPlugin: (p: Omit<Plugin, 'id'>) => void;
  removePlugin: (id: string) => void;
  togglePlugin: (id: string) => void;
  agentSessions: AgentChatSession[];
  activeAgentSessionId: string | null;
  createAgentSession: () => string;
  appendAgentMessage: (sessionId: string, msg: AgentChatMsg) => void;
  setActiveAgentSession: (id: string) => void;
  deleteAgentSession: (id: string) => void;
  notifyChannels: NotifyChannelConfig[];
  setNotifyChannel: (cfg: NotifyChannelConfig) => void;
  removeNotifyChannel: (channel: NotifyChannel) => void;
  sendChannelTest: (channel: NotifyChannel) => Promise<boolean>;
  pushToChannels: (title: string, body: string) => Promise<number>;
  showToast: (message: string) => void;
  resetLocal: () => Promise<void>;
};

const StoreContext = createContext<StoreValue | null>(null);

function initialState(): AppState {
  return {
    // 新装 / 重置后无预置数据：订阅与文章由用户导入（OPML / WebDAV / 扫一扫）或自行添加
    feeds: [],
    articles: [],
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
    agentSessions: [],
    activeAgentSessionId: null,
    notifyChannels: [],
    trash: [],
    usageStats: [],
    noteCategories: [],
    collections: [],
    categoryGroups: [],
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
          dailyReports: stored.dailyReports ?? [],
          notifications: stored.notifications ?? [],
          plugins: stored.plugins ?? [],
          agentSessions: stored.agentSessions ?? [],
          activeAgentSessionId: stored.activeAgentSessionId ?? null,
          notifyChannels: stored.notifyChannels ?? [],
          trash: stored.trash ?? [],
          usageStats: stored.usageStats ?? [],
          accentColor: stored.accentColor,
          searchHistory: stored.searchHistory ?? [],
          avatar: stored.avatar ?? null,
          userName: stored.userName ?? undefined,
          noteCategories: stored.noteCategories ?? [],
          collections: stored.collections ?? [],
          categoryGroups: stored.categoryGroups ?? [],
          autoHideTabBar: stored.autoHideTabBar ?? true,
          aiSummary: stored.aiSummary ?? false,
          aiConfig: stored.aiConfig ?? EMPTY_AI,
          // 画像时间戳兜底：旧数据里已读但缺 readAt 的文章，用首次播种时间近似
          articles: (stored.articles ?? []).map((a) =>
            a.read && !a.readAt ? { ...a, readAt: stored.seededAt || Date.now() } : a
          ),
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
  const accentOverride = isValidHex(state.accentColor)
    ? (state.accentColor as string)
    : null;
  const palette = useMemo(() => {
    let next = basePalette;
    if (accentOverride) {
      // 强调色三件套一起换：主色、浅底（按主题给不同透明度）、底上的文字色
      next = {
        ...basePalette,
        accent: accentOverride,
        accentSoft: accentOverride + (isDark ? '2E' : '1E'),
        accentText: accentTextOn(accentOverride),
      };
    }
    if (Object.keys(themeOverrides).length > 0) next = { ...next, ...themeOverrides };
    return next;
  }, [basePalette, accentOverride, isDark, themeOverrides]);

  // 按天累加使用统计（保留最近 366 天，超出丢弃最旧）
  const bumpUsage = useCallback(
    (patch: Partial<Pick<UsageStat, 'openMs' | 'readCount' | 'refreshCount'>>) => {
      setState((prev) => {
        const date = todayKey();
        const cur =
          (prev.usageStats ?? []).find((s) => s.date === date) ??
          ({ date, openMs: 0, readCount: 0, refreshCount: 0 } as UsageStat);
        const next: UsageStat = {
          date,
          openMs: cur.openMs + (patch.openMs ?? 0),
          readCount: cur.readCount + (patch.readCount ?? 0),
          refreshCount: cur.refreshCount + (patch.refreshCount ?? 0),
        };
        const rest = (prev.usageStats ?? []).filter((s) => s.date !== date);
        return {
          ...prev,
          usageStats: [...rest, next]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(-366),
        };
      });
    },
    []
  );

  const recordActiveMs = useCallback(
    (ms: number) => {
      if (ms <= 0) return;
      bumpUsage({ openMs: ms });
    },
    [bumpUsage]
  );

  const recordArticleRead = useCallback(() => {
    bumpUsage({ readCount: 1 });
  }, [bumpUsage]);

  const recordRefresh = useCallback(() => {
    bumpUsage({ refreshCount: 1 });
  }, [bumpUsage]);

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
    recordRefresh();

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
          arrivedAt: now,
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
        notifications:
          incoming.length > 0
            ? [
                makeNotification(
                  'new_articles',
                  `${incoming.length} 篇新文章`,
                  incoming
                    .slice(0, 3)
                    .map((a) => `· ${a.title}`)
                    .join('\n') + (incoming.length > 3 ? `\n…` : ''),
                  incoming[0].link
                ),
                ...(prev.notifications ?? []),
              ].slice(0, 100)
            : prev.notifications,
      };
    });

    // 新文章推送到用户配置的第三方渠道（纯本地，fire-and-forget）
    if (incoming.length > 0) {
      sendToAll(
        stateRef.current.notifyChannels ?? [],
        `${incoming.length} 篇新文章`,
        incoming.slice(0, 3).map((a) => `· ${a.title}`).join('\n')
      ).catch(() => undefined);
    }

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
  }, [showToast, recordRefresh]);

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
      arrivedAt: Date.now(),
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

  const renameFeed = useCallback((id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.map((f) => (f.id === id ? { ...f, title: trimmed } : f)),
    }));
  }, []);

  const updateFeed = useCallback((id: string, patch: { title?: string; url?: string }) => {
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.map((f) => {
        if (f.id !== id) return f;
        const next = { ...f };
        if (patch.title !== undefined) {
          const t = patch.title.trim();
          if (t) next.title = t;
        }
        if (patch.url !== undefined) {
          const u = patch.url.trim();
          if (u) next.url = u;
        }
        return next;
      }),
    }));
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

  const moveCategory = useCallback((id: string, direction: -1 | 1) => {
    setState((prev) => {
      const list = [...(prev.categories ?? [])];
      const idx = list.findIndex((c) => c.id === id);
      if (idx < 0) return prev;
      const target = idx + direction;
      if (target < 0 || target >= list.length) return prev;
      const [item] = list.splice(idx, 1);
      list.splice(target, 0, item);
      return { ...prev, categories: list };
    });
  }, []);

  // ---- 分类组（大类） ----
  const addCategoryGroup = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    const group: CategoryGroup = {
      id: `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
    };
    setState((prev) => ({
      ...prev,
      categoryGroups: [...(prev.categoryGroups ?? []), group],
    }));
    return group.id;
  }, []);

  const renameCategoryGroup = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      categoryGroups: (prev.categoryGroups ?? []).map((g) =>
        g.id === id ? { ...g, name: trimmed } : g
      ),
    }));
  }, []);

  const removeCategoryGroup = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      categoryGroups: (prev.categoryGroups ?? []).filter((g) => g.id !== id),
      categories: (prev.categories ?? []).map((c) =>
        c.groupId === id ? { ...c, groupId: null } : c
      ),
    }));
  }, []);

  const setCategoryGroup = useCallback((categoryId: string, groupId: string | null) => {
    setState((prev) => ({
      ...prev,
      categories: (prev.categories ?? []).map((c) =>
        c.id === categoryId ? { ...c, groupId } : c
      ),
    }));
  }, []);

  const setFeedCategory = useCallback((feedId: string, categoryId: string | null) => {
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.map((f) => (f.id === feedId ? { ...f, categoryId } : f)),
    }));
  }, []);

  const setFeedsCategory = useCallback((feedIds: string[], categoryId: string | null) => {
    const ids = new Set(feedIds);
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.map((f) => (ids.has(f.id) ? { ...f, categoryId } : f)),
    }));
  }, []);

  const setFeedPinned = useCallback((feedId: string, pinned: boolean) => {
    setState((prev) => ({
      ...prev,
      feeds: prev.feeds.map((f) => (f.id === feedId ? { ...f, pinned } : f)),
    }));
  }, []);

  // ---- 自定义列表（收藏集） ----
  const addCollection = useCallback((name: string, feedIds?: string[]) => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    const collection: Collection = {
      id: `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      feedIds: Array.isArray(feedIds) ? feedIds : [],
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      collections: [...(prev.collections ?? []), collection],
    }));
    return collection.id;
  }, []);

  const renameCollection = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      collections: (prev.collections ?? []).map((c) => (c.id === id ? { ...c, name: trimmed } : c)),
    }));
  }, []);

  const removeCollection = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      collections: (prev.collections ?? []).filter((c) => c.id !== id),
    }));
  }, []);

  const toggleFeedInCollection = useCallback((collectionId: string, feedId: string) => {
    setState((prev) => ({
      ...prev,
      collections: (prev.collections ?? []).map((c) => {
        if (c.id !== collectionId) return c;
        const has = c.feedIds.includes(feedId);
        return {
          ...c,
          feedIds: has ? c.feedIds.filter((fid) => fid !== feedId) : [...c.feedIds, feedId],
        };
      }),
    }));
  }, []);

  // 批量加入收藏集：只增不减，按 feedIds 去重
  const addFeedsToCollection = useCallback((collectionId: string, feedIds: string[]) => {
    setState((prev) => ({
      ...prev,
      collections: (prev.collections ?? []).map((c) =>
        c.id === collectionId
          ? { ...c, feedIds: [...new Set([...c.feedIds, ...feedIds])] }
          : c
      ),
    }));
  }, []);

  const importOpml = useCallback((xml: string) => {
    const items = parseOpml(xml);
    const current = stateRef.current;
    const known = new Set(current.feeds.map((f) => feedUrlKey(f.url)));
    const newFeeds: Feed[] = [];
    let skipped = 0;

    // 收集需要的分类名（文件夹 → 分类，按出现顺序、去重、忽略空）
    const wantedCats: string[] = [];
    const seenCat = new Set<string>();
    for (const item of items) {
      const cat = item.category?.trim();
      if (!cat) continue;
      const key = cat.toLowerCase();
      if (!seenCat.has(key)) {
        seenCat.add(key);
        wantedCats.push(cat);
      }
    }

    items.forEach((item, index) => {
      const url = normalizeFeedUrl(item.xmlUrl);
      if (!/^https?:\/\/.+/i.test(url)) {
        skipped += 1;
        return;
      }
      const key = feedUrlKey(url);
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
        categoryId: item.category?.trim() ? item.category.trim() : null,
      });
    });

    if (newFeeds.length > 0) {
      setState((prev) => {
        // 文件夹 → 分类：合并现有分类 + 新建缺失分类（按名去重，不区分大小写）
        const categories = [...(prev.categories ?? [])];
        const catByKey = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
        for (const name of wantedCats) {
          if (catByKey.has(name.toLowerCase())) continue;
          const id = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
          categories.push({ id, name });
          catByKey.set(name.toLowerCase(), id);
        }
        const feeds = newFeeds.map((feed) => ({
          ...feed,
          categoryId: feed.categoryId
            ? catByKey.get(feed.categoryId.toLowerCase()) ?? null
            : null,
        }));
        const addedKeys = new Set(feeds.map((feed) => feedUrlKey(feed.url)));
        return {
          ...prev,
          categories,
          feeds: [...prev.feeds, ...feeds],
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
      categoryGroups: Array.isArray(payload.categoryGroups)
        ? payload.categoryGroups
        : prev.categoryGroups ?? [],
      autoHideTabBar: payload.autoHideTabBar ?? prev.autoHideTabBar ?? true,
      aiSummary: payload.aiSummary ?? prev.aiSummary ?? false,
      aiConfig: payload.aiConfig ?? prev.aiConfig ?? EMPTY_AI,
      accentColor: payload.accentColor ?? prev.accentColor ?? undefined,
      avatar: payload.avatar ?? prev.avatar ?? null,
      userName: payload.userName ?? prev.userName ?? undefined,
      searchHistory: Array.isArray(payload.searchHistory) ? payload.searchHistory : prev.searchHistory ?? [],
      noteCategories: Array.isArray(payload.noteCategories) ? payload.noteCategories : prev.noteCategories ?? [],
      trash: Array.isArray(payload.trash) ? payload.trash : prev.trash ?? [],
      plugins: Array.isArray(payload.plugins) ? payload.plugins : prev.plugins ?? [],
      notifyChannels: Array.isArray(payload.notifyChannels) ? payload.notifyChannels : prev.notifyChannels ?? [],
      dailyReports: Array.isArray(payload.dailyReports) ? payload.dailyReports : prev.dailyReports ?? [],
      agentSessions: Array.isArray(payload.agentSessions) ? payload.agentSessions : prev.agentSessions ?? [],
      collections: Array.isArray(payload.collections) ? payload.collections : prev.collections ?? [],
      notes,
      deletedFeedUrls: Array.isArray(payload.deletedFeedUrls)
        ? payload.deletedFeedUrls
        : prev.deletedFeedUrls,
      lastRefreshAt: Date.now(),
    }));
  }, []);

  // 扫一扫迁移：合并导入的订阅与偏好，保留当前文章（文章由各源重新抓取），
  // 分类按名称匹配，避免源设备的 categoryId 在新设备失效
  const applyMigrate = useCallback((payload: MigratePayload) => {
    if (!payload || !Array.isArray(payload.feeds)) return;
    setState((prev) => {
      const srcCatById = new Map(
        (payload.categories ?? []).map((c) => [c.id, c])
      );
      const categories = [...(prev.categories ?? [])];
      const catIds = new Set(categories.map((c) => c.id));
      for (const c of payload.categories ?? []) {
        if (c && typeof c.id === 'string' && !catIds.has(c.id)) {
          categories.push(c);
          catIds.add(c.id);
        }
      }
      const dstCatByName = new Map(
        categories.map((c) => [c.name.toLowerCase(), c.id])
      );

      const known = new Set(prev.feeds.map((f) => feedUrlKey(f.url)));
      const newFeeds: Feed[] = [];
      payload.feeds.forEach((mf) => {
        if (!mf || typeof mf.url !== 'string' || !/^https?:\/\/.+/i.test(mf.url)) return;
        const key = feedUrlKey(mf.url);
        if (known.has(key)) return;
        known.add(key);
        // 分类映射：源设备 categoryId → 源分类名 → 本设备同名分类 id
        let catId: string | null = null;
        if (mf.categoryId) {
          const srcCat = srcCatById.get(mf.categoryId);
          if (srcCat) catId = dstCatByName.get(srcCat.name.toLowerCase()) ?? null;
        }
        newFeeds.push({
          id: `feed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          title: (mf.title && mf.title !== mf.url ? mf.title : hostOf(mf.url)) || mf.url,
          url: mf.url,
          siteUrl: mf.siteUrl || mf.url,
          description: mf.description || hostOf(mf.url),
          color: FEED_COLORS[(prev.feeds.length + newFeeds.length) % FEED_COLORS.length],
          addedAt: Date.now(),
          lastFetchedAt: null,
          error: null,
          categoryId: catId,
        });
      });

      const newKeys = new Set(newFeeds.map((f) => feedUrlKey(f.url)));
      // 收藏集：迁移负载用 url 列表标识，按本设备 feed url→id 重映射（含本次新增的 newFeeds）
      const urlToId = new Map<string, string>();
      for (const f of [...prev.feeds, ...newFeeds]) urlToId.set(feedUrlKey(f.url), f.id);
      const collections = [...(prev.collections ?? [])];
      // 去重：同名（不区分大小写）或订阅源集合完全相同（排序后签名）都跳过，
      // 避免多次迁移重复建收藏集。feedIds 按本设备 url→id 重映射后再取签名。
      const colByName = new Set(collections.map((c) => c.name.toLowerCase()));
      const colFeedSig = new Set(
        collections.map((c) => [...c.feedIds].sort().join('\u0000'))
      );
      for (const mc of payload.collections ?? []) {
        if (!mc || typeof mc.name !== 'string' || !mc.name.trim()) continue;
        const name = mc.name.trim();
        if (colByName.has(name.toLowerCase())) continue;
        const feedIds = mc.feedUrls
          .map((u) => urlToId.get(feedUrlKey(u)))
          .filter((id): id is string => Boolean(id));
        const sig = [...feedIds].sort().join('\u0000');
        // 空源集合不按内容去重（用户可能想保留多个空列表），仅同名拦
        if (feedIds.length > 0 && colFeedSig.has(sig)) continue;
        collections.push({
          id: `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          feedIds,
          createdAt: Date.now(),
        });
        colByName.add(name.toLowerCase());
        colFeedSig.add(sig);
      }
      return {
        ...prev,
        feeds: [...prev.feeds, ...newFeeds],
        categories,
        themeMode: payload.themeMode ?? prev.themeMode,
        readerFont: payload.readerFont ?? prev.readerFont,
        autoHideTabBar: payload.autoHideTabBar ?? prev.autoHideTabBar ?? true,
        aiSummary: payload.aiSummary ?? prev.aiSummary ?? false,
        aiConfig: payload.aiConfig ?? prev.aiConfig ?? EMPTY_AI,
        collections,
        deletedFeedUrls: prev.deletedFeedUrls.filter((u) => !newKeys.has(feedUrlKey(u))),
      };
    });
  }, []);

  // 生成今日日报：聚合当天新文章 → AI 生成（失败回退本地），按日期去重，最多留 30 天
  const generateDailyNow = useCallback(async (): Promise<DailyReport | null> => {
    const current = stateRef.current;
    const report = await generateDaily(current.articles, current.feeds);
    if (report.articleCount === 0) return null;
    setState((prev) => {
      const others = (prev.dailyReports ?? []).filter((r) => r.date !== report.date);
      return {
        ...prev,
        dailyReports: [report, ...others].slice(0, 30),
        notifications: [
          makeNotification(
            'daily',
            report.title,
            report.content.slice(0, 160),
            report.id
          ),
          ...(prev.notifications ?? []),
        ].slice(0, 100),
      };
    });
    // 日报生成后推送到用户配置的第三方渠道（纯本地，fire-and-forget）
    sendToAll(
      stateRef.current.notifyChannels ?? [],
      report.title,
      report.content.slice(0, 160)
    ).catch(() => undefined);
    return report;
  }, []);

  // 启动补生成：今天还没有日报、且今天有新文章时自动生成（app 打开时触发，无后台任务）
  const maybeGenerateDaily = useCallback(async (): Promise<DailyReport | null> => {
    const current = stateRef.current;
    const today = todayKey();
    const hasToday = (current.dailyReports ?? []).some((r) => r.date === today);
    if (hasToday) return null;
    if (collectTodayGroups(current.articles, current.feeds).length === 0) return null;
    return generateDailyNow();
  }, [generateDailyNow]);

  // 手动推送一条通知（去重同 id，保留最近 100 条）
  const pushNotification = useCallback((n: AppNotification) => {
    if (!n || typeof n.id !== 'string') return;
    setState((prev) => ({
      ...prev,
      notifications: [n, ...(prev.notifications ?? []).filter((x) => x.id !== n.id)].slice(0, 100),
    }));
  }, []);

  const markNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications ?? []).map((n) =>
        n.read ? n : { ...n, read: true }
      ),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setState((prev) => ({ ...prev, notifications: [] }));
  }, []);

  const addPlugin = useCallback((p: Omit<Plugin, 'id'>) => {
    const plugin: Plugin = {
      ...p,
      id: `plugin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({ ...prev, plugins: [...(prev.plugins ?? []), plugin] }));
  }, []);

  const removePlugin = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      plugins: (prev.plugins ?? []).filter((p) => p.id !== id),
    }));
  }, []);

  const togglePlugin = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      plugins: (prev.plugins ?? []).map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    }));
  }, []);

  // ---- AI 助手聊天会话（多会话持久化） ----
  const createAgentSession = useCallback((): string => {
    const id = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      agentSessions: [
        { id, title: '新聊天', createdAt: now, updatedAt: now, messages: [] },
        ...(prev.agentSessions ?? []),
      ].slice(0, 20),
      activeAgentSessionId: id,
    }));
    return id;
  }, []);

  const appendAgentMessage = useCallback((sessionId: string, msg: AgentChatMsg) => {
    setState((prev) => ({
      ...prev,
      agentSessions: (prev.agentSessions ?? []).map((s) => {
        if (s.id !== sessionId) return s;
        const messages = [...s.messages, msg].slice(-200);
        // 会话标题取第一条用户文字消息前 14 字
        const firstUser = messages.find((m) => m.role === 'user' && m.text && m.text !== '📷');
        const title = firstUser ? firstUser.text.slice(0, 14) : s.title;
        return { ...s, messages, updatedAt: msg.ts, title };
      }),
    }));
  }, []);

  const setActiveAgentSession = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeAgentSessionId: id }));
  }, []);

  const deleteAgentSession = useCallback((id: string) => {
    setState((prev) => {
      const sessions = (prev.agentSessions ?? []).filter((s) => s.id !== id);
      const active =
        prev.activeAgentSessionId === id
          ? sessions[0]?.id ?? null
          : prev.activeAgentSessionId ?? null;
      return { ...prev, agentSessions: sessions, activeAgentSessionId: active };
    });
  }, []);

  // ---- 第三方通知推送渠道（用户自配，纯本地发送） ----
  const setNotifyChannel = useCallback((cfg: NotifyChannelConfig) => {
    setState((prev) => {
      const others = (prev.notifyChannels ?? []).filter((c) => c.channel !== cfg.channel);
      return { ...prev, notifyChannels: [...others, cfg] };
    });
  }, []);

  const removeNotifyChannel = useCallback((channel: NotifyChannel) => {
    setState((prev) => ({
      ...prev,
      notifyChannels: (prev.notifyChannels ?? []).filter((c) => c.channel !== channel),
    }));
  }, []);

  const pushToChannels = useCallback(async (title: string, body: string): Promise<number> => {
    const channels = stateRef.current.notifyChannels ?? [];
    return sendToAll(channels, title, body);
  }, []);

  const sendChannelTest = useCallback(async (channel: NotifyChannel): Promise<boolean> => {
    const cfg = (stateRef.current.notifyChannels ?? []).find((c) => c.channel === channel);
    if (!cfg) return false;
    try {
      await testChannel(cfg);
      return true;
    } catch {
      return false;
    }
  }, []);

  const getSnapshot = useCallback((): BackupPayload => {    const current = stateRef.current;
    return {
      version: 1,
      app: 'drift',
      exportedAt: Date.now(),
      feeds: current.feeds,
      articles: current.articles,
      themeMode: current.themeMode,
      readerFont: current.readerFont,
      categories: current.categories ?? [],
      categoryGroups: current.categoryGroups ?? [],
      notes: current.notes ?? [],
      autoHideTabBar: current.autoHideTabBar ?? true,
      aiSummary: current.aiSummary ?? false,
      aiConfig: current.aiConfig ?? EMPTY_AI,
      accentColor: current.accentColor ?? null,
      avatar: current.avatar ?? null,
      userName: current.userName ?? undefined,
      searchHistory: current.searchHistory ?? [],
      noteCategories: current.noteCategories ?? [],
      trash: current.trash ?? [],
      plugins: current.plugins ?? [],
      notifyChannels: current.notifyChannels ?? [],
      dailyReports: current.dailyReports ?? [],
      agentSessions: current.agentSessions ?? [],
      collections: current.collections ?? [],
      deletedFeedUrls: current.deletedFeedUrls,
    };
  }, []);

  const toggleRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => {
        if (a.id !== id) return a;
        const read = !a.read;
        // 画像依赖 readAt：标记已读写入时间，标回未读清掉
        return { ...a, read, readAt: read ? Date.now() : undefined };
      }),
    }));
  }, []);

  const markArticleRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) =>
        a.id === id ? { ...a, read: true, readAt: Date.now() } : a
      ),
    }));
  }, []);

  const toggleStar = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.id === id ? { ...a, starred: !a.starred } : a)),
    }));
  }, []);

  const toggleArchiveArticle = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.id === id ? { ...a, archived: !a.archived } : a)),
    }));
  }, []);

  const toggleArchiveNote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: (prev.notes ?? []).map((n) => (n.id === id ? { ...n, archived: !n.archived } : n)),
    }));
  }, []);

  const setNoteCategory = useCallback((id: string, categoryId: string | null) => {
    setState((prev) => ({
      ...prev,
      notes: (prev.notes ?? []).map((n) => (n.id === id ? { ...n, categoryId } : n)),
    }));
  }, []);

  const addNoteCategory = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    const existing = stateRef.current.noteCategories?.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) return existing.id;
    const category: Category = {
      id: `ncat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
    };
    setState((prev) => ({
      ...prev,
      noteCategories: [...(prev.noteCategories ?? []), category],
    }));
    return category.id;
  }, []);

  const removeNoteCategory = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      noteCategories: (prev.noteCategories ?? []).filter((c) => c.id !== id),
      notes: (prev.notes ?? []).map((n) => (n.categoryId === id ? { ...n, categoryId: null } : n)),
    }));
  }, []);

  const markAllRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.read ? a : { ...a, read: true, readAt: Date.now() })),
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

  // 收藏页「删除」：取消星标 + 文章快照进回收站（可恢复）
  const moveArticleToTrash = useCallback((id: string) => {
    setState((prev) => {
      const article = prev.articles.find((a) => a.id === id);
      if (!article) return prev;
      const trashItem: TrashItem = {
        id: `trash-${article.id}`,
        kind: 'article',
        article,
        deletedAt: Date.now(),
      };
      return {
        ...prev,
        articles: prev.articles.map((a) => (a.id === id ? { ...a, starred: false } : a)),
        trash: [trashItem, ...(prev.trash ?? [])].slice(0, 200),
      };
    });
  }, []);

  // 笔记「删除」：移除 + 快照进回收站
  const removeNoteToTrash = useCallback((id: string) => {
    setState((prev) => {
      const note = (prev.notes ?? []).find((n) => n.id === id);
      if (!note) return prev;
      const trashItem: TrashItem = {
        id: `trash-${note.id}`,
        kind: 'note',
        note,
        deletedAt: Date.now(),
      };
      return {
        ...prev,
        notes: (prev.notes ?? []).filter((n) => n.id !== id),
        trash: [trashItem, ...(prev.trash ?? [])].slice(0, 200),
      };
    });
  }, []);

  // 从回收站恢复：收藏重新星标，笔记重新插入
  const restoreTrash = useCallback((id: string) => {
    setState((prev) => {
      const item = (prev.trash ?? []).find((t) => t.id === id);
      if (!item) return prev;
      if (item.kind === 'article' && item.article) {
        const stillThere = prev.articles.some((a) => a.id === item.article!.id);
        return {
          ...prev,
          articles: stillThere
            ? prev.articles.map((a) => (a.id === item.article!.id ? { ...a, starred: true } : a))
            : prev.articles,
          trash: (prev.trash ?? []).filter((t) => t.id !== id),
        };
      }
      if (item.kind === 'note' && item.note) {
        const exists = (prev.notes ?? []).some((n) => n.id === item.note!.id);
        return {
          ...prev,
          notes: exists ? prev.notes : [item.note, ...(prev.notes ?? [])],
          trash: (prev.trash ?? []).filter((t) => t.id !== id),
        };
      }
      return prev;
    });
  }, []);

  // 彻底删除（不可恢复）
  const purgeTrash = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      trash: (prev.trash ?? []).filter((t) => t.id !== id),
    }));
  }, []);

  const clearTrash = useCallback(() => {
    setState((prev) => ({ ...prev, trash: [] }));
  }, []);

  const setAutoHideTabBar = useCallback((value: boolean) => {
    setState((prev) => ({ ...prev, autoHideTabBar: value }));
  }, []);

  const setAccentColor = useCallback((hex: string | null) => {
    setState((prev) => ({ ...prev, accentColor: hex ?? undefined }));
  }, []);

  const setArticleProgress = useCallback((id: string, progress: number) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((art) => (art.id === id ? { ...art, readProgress: progress } : art)),
    }));
  }, []);

  const setAvatar = useCallback((avatar: Avatar | null) => {
    setState((prev) => ({ ...prev, avatar: avatar ?? undefined }));
  }, []);

  // 名字留空 = 恢复默认展示（头像下标题回落到画像语/应用名）
  const setUserName = useCallback((name: string | null) => {
    setState((prev) => ({ ...prev, userName: name?.trim() || undefined }));
  }, []);

  const addSearchHistory = useCallback((query: string) => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setState((prev) => ({
      ...prev,
      searchHistory: [trimmed, ...(prev.searchHistory ?? []).filter((q) => q !== trimmed)].slice(0, 6),
    }));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setState((prev) => ({ ...prev, searchHistory: [] }));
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
      dailyReports: state.dailyReports ?? [],
      notifications: state.notifications ?? [],
      plugins: state.plugins ?? [],
      autoHideTabBar: state.autoHideTabBar ?? true,
      accentColor: state.accentColor ?? null,
      avatar: state.avatar ?? null,
      userName: state.userName ?? null,
      searchHistory: state.searchHistory ?? [],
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
      applyMigrate,
      getSnapshot,
      removeFeed,
      renameFeed,
      updateFeed,
      addCategory,
      renameCategory,
      removeCategory,
      moveCategory,
      setFeedCategory,
      setFeedsCategory,
      setFeedPinned,
      categoryGroups: state.categoryGroups ?? [],
      addCategoryGroup,
      renameCategoryGroup,
      removeCategoryGroup,
      setCategoryGroup,
      collections: state.collections ?? [],
      addCollection,
      renameCollection,
      removeCollection,
      toggleFeedInCollection,
      addFeedsToCollection,
      addNote,
      removeNote,
      toggleArchiveArticle,
      toggleArchiveNote,
      setNoteCategory,
      addNoteCategory,
      removeNoteCategory,
      noteCategories: state.noteCategories ?? [],
      trash: state.trash ?? [],
      moveArticleToTrash,
      removeNoteToTrash,
      restoreTrash,
      purgeTrash,
      clearTrash,
      usageStats: state.usageStats ?? [],
      recordActiveMs,
      recordArticleRead,
      recordRefresh,
      setAutoHideTabBar,
      setAccentColor,
      setArticleProgress,
      setAvatar,
      setUserName,
      addSearchHistory,
      clearSearchHistory,
      setAiSummary,
      setAiConfig,
      refreshAll,
      toggleRead,
      markArticleRead,
      toggleStar,
      markAllRead,
      setThemeMode,
      setReaderFont,
      generateDailyNow,
      maybeGenerateDaily,
      pushNotification,
      markNotificationsRead,
      clearNotifications,
      addPlugin,
      removePlugin,
      togglePlugin,
      agentSessions: state.agentSessions ?? [],
      activeAgentSessionId: state.activeAgentSessionId ?? null,
      createAgentSession,
      appendAgentMessage,
      setActiveAgentSession,
      deleteAgentSession,
      notifyChannels: state.notifyChannels ?? [],
      setNotifyChannel,
      removeNotifyChannel,
      sendChannelTest,
      pushToChannels,
      showToast,
      resetLocal,
    }),
    [
      ready,
      state.feeds,
      state.articles,
      state.categories,
      state.notes,
      state.dailyReports,
      state.notifications,
      state.plugins,
      state.agentSessions,
      state.activeAgentSessionId,
      state.notifyChannels,
      state.autoHideTabBar,
      state.accentColor,
      state.avatar,
      state.userName,
      state.searchHistory,
      state.aiSummary,
      state.aiConfig,
      state.themeMode,
      addNote,
      removeNote,
      toggleArchiveArticle,
      toggleArchiveNote,
      setNoteCategory,
      addNoteCategory,
      removeNoteCategory,
      state.noteCategories,
      state.trash,
      moveArticleToTrash,
      removeNoteToTrash,
      restoreTrash,
      purgeTrash,
      clearTrash,
      state.usageStats,
      recordActiveMs,
      recordArticleRead,
      recordRefresh,
      setAutoHideTabBar,
      setAccentColor,
      setArticleProgress,
      setAvatar,
      setUserName,
      addSearchHistory,
      clearSearchHistory,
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
      applyMigrate,
      getSnapshot,
      removeFeed,
      renameFeed,
      updateFeed,
      addCategory,
      renameCategory,
      removeCategory,
      moveCategory,
      setFeedCategory,
      setFeedsCategory,
      setFeedPinned,
      state.categoryGroups,
      addCategoryGroup,
      renameCategoryGroup,
      removeCategoryGroup,
      setCategoryGroup,
      state.collections,
      addCollection,
      renameCollection,
      removeCollection,
      toggleFeedInCollection,
      addFeedsToCollection,
      refreshAll,
      toggleRead,
      markArticleRead,
      toggleStar,
      markAllRead,
      setThemeMode,
      setReaderFont,
      generateDailyNow,
      maybeGenerateDaily,
      pushNotification,
      markNotificationsRead,
      clearNotifications,
      addPlugin,
      removePlugin,
      togglePlugin,
      createAgentSession,
      appendAgentMessage,
      setActiveAgentSession,
      deleteAgentSession,
      setNotifyChannel,
      removeNotifyChannel,
      sendChannelTest,
      pushToChannels,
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