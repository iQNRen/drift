import type { AiConfig, Article, Category, Feed, Note, ReaderFont } from '../types';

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
    deletedFeedUrls: Array.isArray(data.deletedFeedUrls)
      ? (data.deletedFeedUrls as unknown[]).filter((url): url is string => typeof url === 'string')
      : [],
  };
}