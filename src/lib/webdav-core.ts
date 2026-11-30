import type {
  AgentChatSession,
  AiConfig,
  Article,
  Avatar,
  Category,
  CategoryGroup,
  Collection,
  DailyReport,
  Feed,
  Note,
  NotifyChannelConfig,
  Plugin,
  ReaderFont,
  TrashItem,
} from '../types';

export type WebDavConfig = {
  baseUrl: string;
  username: string;
  password: string;
  path: string;
  autoSync: boolean;
};

export type BackupPayload = {
  version: 1;
  app: 'drift';
  exportedAt: number;
  feeds: Feed[];
  articles: Article[];
  themeMode: 'light' | 'dark' | 'system';
  readerFont: ReaderFont;
  categories?: Category[];
  notes?: Note[];
  autoHideTabBar?: boolean;
  aiSummary?: boolean;
  aiConfig?: AiConfig;
  accentColor?: string | null;
  avatar?: Avatar | null;
  userName?: string;
  searchHistory?: string[];
  noteCategories?: Category[];
  trash?: TrashItem[];
  plugins?: Plugin[];
  notifyChannels?: NotifyChannelConfig[];
  dailyReports?: DailyReport[];
  agentSessions?: AgentChatSession[];
  collections?: Collection[];
  /** 分类组（大类） */
  categoryGroups?: CategoryGroup[];
  deletedFeedUrls: string[];
};

export const DEFAULT_WEBDAV: WebDavConfig = {
  baseUrl: '',
  username: '',
  password: '',
  path: 'drift/backup.json',
  autoSync: false,
};

function utf8Bytes(input: string): number[] {
  const out: number[] = [];
  for (const char of input) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    } else if (code < 0x10000) {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 63),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63)
      );
    }
  }
  return out;
}

export function encodeBase64(input: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const bytes = utf8Bytes(input);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += alphabet[(triple >> 18) & 63];
    out += alphabet[(triple >> 12) & 63];
    out += b1 === undefined ? '=' : alphabet[(triple >> 6) & 63];
    out += b2 === undefined ? '=' : alphabet[triple & 63];
  }
  return out;
}

export function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, '') + '/';
}

export function normalizePath(input: string): string {
  const trimmed = input.trim().replace(/^\/+/, '');
  return trimmed || DEFAULT_WEBDAV.path;
}

export function joinUrl(baseUrl: string, path: string): string {
  return (
    normalizeBaseUrl(baseUrl) +
    normalizePath(path)
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/')
  );
}

function feedKey(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

function unionByKey<T>(local: T[] | undefined, remote: T[] | undefined, keyOf: (item: T) => string): T[] {
  const byKey = new Map<string, T>();
  for (const item of [...(local ?? []), ...(remote ?? [])]) {
    if (!item) continue;
    const k = keyOf(item);
    if (!k) continue;
    const existing = byKey.get(k);
    if (!existing) byKey.set(k, item);
  }
  return [...byKey.values()];
}

export function mergeBackup(local: BackupPayload, remote: BackupPayload): BackupPayload {
  const tombstones = new Set(
    [...(local.deletedFeedUrls ?? []), ...(remote.deletedFeedUrls ?? [])].map(feedKey)
  );
  const seenFeeds = new Set<string>();
  const feeds: Feed[] = [];

  for (const feed of [...local.feeds, ...remote.feeds]) {
    const key = feedKey(feed.url);
    if (!key || seenFeeds.has(key) || tombstones.has(key)) continue;
    seenFeeds.add(key);
    feeds.push(feed);
  }

  const feedIds = new Set(feeds.map((feed) => feed.id));
  const localIdByUrl = new Map(local.feeds.map((feed) => [feedKey(feed.url), feed.id]));
  const remoteToLocalFeed = new Map<string, string>();
  remote.feeds.forEach((feed) => {
    const localId = localIdByUrl.get(feedKey(feed.url));
    if (localId) remoteToLocalFeed.set(feed.id, localId);
  });

  const merged = new Map<string, Article>(local.articles.map((article) => [article.id, article]));
  const linkToId = new Map<string, string>();
  local.articles.forEach((article) => {
    if (article.link) linkToId.set(article.link, article.id);
  });

  for (const article of remote.articles) {
    const mappedFeedId = remoteToLocalFeed.get(article.feedId) ?? article.feedId;
    if (!feedIds.has(mappedFeedId)) continue;

    const candidate: Article =
      mappedFeedId === article.feedId ? article : { ...article, feedId: mappedFeedId };
    const existingId =
      merged.has(candidate.id) || !candidate.link ? candidate.id : linkToId.get(candidate.link);
    const existing = existingId ? merged.get(existingId) : undefined;

    if (!existing) {
      merged.set(candidate.id, candidate);
      if (candidate.link) linkToId.set(candidate.link, candidate.id);
      continue;
    }

    const newerContent =
      candidate.publishedAt > existing.publishedAt
        ? {
            title: candidate.title,
            summary: candidate.summary,
            content: candidate.content,
            cover: candidate.cover,
            author: candidate.author,
            publishedAt: candidate.publishedAt,
          }
        : {};
    merged.set(existing.id, {
      ...existing,
      ...newerContent,
      feedId: existing.feedId,
      read: existing.read || candidate.read,
      starred: existing.starred || candidate.starred,
    });
  }

  return {
    version: 1,
    app: 'drift',
    exportedAt: Date.now(),
    feeds,
    articles: [...merged.values()]
      .filter((article) => feedIds.has(article.feedId))
      .sort((a, b) => b.publishedAt - a.publishedAt),
    themeMode: local.themeMode,
    readerFont: local.readerFont,
    categories: [...(local.categories ?? []), ...(remote.categories ?? [])].filter(
      (category, index, all) =>
        category && typeof category.id === 'string' && all.findIndex((c) => c.id === category.id) === index
    ),
    autoHideTabBar: local.autoHideTabBar ?? remote.autoHideTabBar,
    aiSummary: local.aiSummary ?? remote.aiSummary,
    aiConfig: local.aiConfig ?? remote.aiConfig,
    accentColor: remote.accentColor ?? local.accentColor ?? null,
    avatar: remote.avatar ?? local.avatar ?? null,
    searchHistory: [...new Set([...(remote.searchHistory ?? []), ...(local.searchHistory ?? [])])].slice(0, 6),
    noteCategories: unionByKey<Category>(local.noteCategories, remote.noteCategories, (c) => c.id),
    trash: unionByKey<TrashItem>(local.trash, remote.trash, (t) => t.id),
    plugins: unionByKey<Plugin>(local.plugins, remote.plugins, (p) => p.id),
    notifyChannels: unionByKey<NotifyChannelConfig>(local.notifyChannels, remote.notifyChannels, (c) => c.channel),
    dailyReports: unionByKey<DailyReport>(local.dailyReports, remote.dailyReports, (r) => r.id),
    agentSessions: unionByKey<AgentChatSession>(local.agentSessions, remote.agentSessions, (s) => s.id),
    collections: unionByKey<Collection>(local.collections, remote.collections, (c) => c.id),
    categoryGroups: unionByKey<CategoryGroup>(
      local.categoryGroups,
      remote.categoryGroups,
      (g) => g.id
    ),
    deletedFeedUrls: [...tombstones],
  };
}

export function parseBackup(text: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('云端文件不是有效的 JSON 备份');
  }
  const data = parsed as Partial<BackupPayload>;
  if (!data || data.version !== 1 || !Array.isArray(data.feeds) || !Array.isArray(data.articles)) {
    throw new Error('备份格式不兼容');
  }
  return {
    version: 1,
    app: 'drift',
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : Date.now(),
    feeds: data.feeds as Feed[],
    articles: data.articles as Article[],
    themeMode:
      data.themeMode === 'light' || data.themeMode === 'dark' || data.themeMode === 'system'
        ? data.themeMode
        : 'system',
    readerFont:
      data.readerFont === 'small' || data.readerFont === 'large' ? data.readerFont : 'normal',
    categories: Array.isArray(data.categories)
      ? (data.categories as unknown[]).filter(
          (category): category is Category =>
            Boolean(category) &&
            typeof (category as Category).id === 'string' &&
            typeof (category as Category).name === 'string'
        )
      : [],
    collections: Array.isArray(data.collections)
      ? (data.collections as unknown[]).filter(
          (collection): collection is Collection =>
            Boolean(collection) &&
            typeof (collection as Collection).id === 'string' &&
            typeof (collection as Collection).name === 'string' &&
            Array.isArray((collection as Collection).feedIds)
        )
      : [],
    categoryGroups: Array.isArray(data.categoryGroups)
      ? (data.categoryGroups as unknown[]).filter(
          (group): group is CategoryGroup =>
            Boolean(group) &&
            typeof (group as CategoryGroup).id === 'string' &&
            typeof (group as CategoryGroup).name === 'string'
        )
      : [],
    deletedFeedUrls: Array.isArray(data.deletedFeedUrls)
      ? (data.deletedFeedUrls as unknown[]).filter((url): url is string => typeof url === 'string')
      : [],
  };
}