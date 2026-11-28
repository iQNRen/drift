/**
 * 扫一扫迁移：把 Drift 的订阅 + 设置编码进二维码，新设备扫码导入。
 * 只迁移订阅与偏好（不含文章正文，文章会由各源重新抓取），
 * 保证二维码体积可控（二维码容量有限，约 2.9KB @L 纠错）。
 */

import type { AiConfig, Category, ReaderFont } from '../types';
import type { BackupPayload, WebDavConfig } from './webdav-core';

/** 迁移负载里每条的订阅（精简字段，控制体积） */
export type MigrateFeed = {
  url: string;
  title: string;
  siteUrl: string;
  description: string;
  categoryId?: string | null;
};

/**
 * 迁移负载里的收藏集：用订阅源 url 列表标识。
 * 迁移中 feed 只带 url（无 id），收藏集的 feedIds 需按 url 重映射到新设备 feed id。
 */
export type MigrateCollection = {
  name: string;
  feedUrls: string[];
};

/** 扫一扫迁移负载（短字段名压缩体积） */
export type MigratePayload = {
  v: 1;
  app: 'drift';
  exportedAt: number;
  feeds: MigrateFeed[];
  categories?: Category[];
  themeMode?: 'light' | 'dark' | 'system';
  readerFont?: ReaderFont;
  autoHideTabBar?: boolean;
  aiSummary?: boolean;
  aiConfig?: AiConfig;
  collections?: MigrateCollection[];
  webdav?: WebDavConfig;
};

const SCHEME_PREFIX = 'drift://migrate?d=';
const MAX_QR_BYTES = 2900;

// ---------- UTF-8 + Base64URL（不依赖 btoa/atob，规避 Hermes 的 Unicode 坑） ----------

function utf8ToBytes(input: string): number[] {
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

function bytesToUtf8(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
      i += 1;
    } else if ((b0 & 0xe0) === 0xc0) {
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
      i += 2;
    } else if ((b0 & 0xf0) === 0xe0) {
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f));
      i += 3;
    } else {
      out += String.fromCharCode(
        ((b0 & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f)
      );
      i += 4;
    }
  }
  return out;
}

const B64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function base64UrlEncode(input: string): string {
  const bytes = utf8ToBytes(input);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += B64URL_ALPHABET[(triple >> 18) & 63];
    out += B64URL_ALPHABET[(triple >> 12) & 63];
    out += b1 === undefined ? '' : B64URL_ALPHABET[(triple >> 6) & 63];
    out += b2 === undefined ? '' : B64URL_ALPHABET[triple & 63];
  }
  return out;
}

export function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = B64URL_ALPHABET.indexOf(padded[i]);
    const c1 = B64URL_ALPHABET.indexOf(padded[i + 1]);
    const c2 = padded[i + 2] === '=' ? -1 : B64URL_ALPHABET.indexOf(padded[i + 2]);
    const c3 = padded[i + 3] === '=' ? -1 : B64URL_ALPHABET.indexOf(padded[i + 3]);
    const triple = (c0 << 18) | (c1 << 12) | ((c2 >= 0 ? c2 : 0) << 6) | (c3 >= 0 ? c3 : 0);
    bytes.push((triple >> 16) & 0xff);
    if (c2 >= 0) bytes.push((triple >> 8) & 0xff);
    if (c3 >= 0) bytes.push(triple & 0xff);
  }
  return bytesToUtf8(bytes);
}

// ---------- 负载构造 / 解析 ----------

/** 从完整 BackupPayload（或 store 快照）构造迁移负载，只保留订阅 + 偏好 */
export function buildMigratePayload(snapshot: BackupPayload): MigratePayload {
  return {
    v: 1,
    app: 'drift',
    exportedAt: Date.now(),
    feeds: snapshot.feeds.map((feed) => ({
      url: feed.url,
      title: feed.title,
      siteUrl: feed.siteUrl,
      description: feed.description,
      categoryId: feed.categoryId ?? null,
    })),
    categories: snapshot.categories ?? [],
    themeMode: snapshot.themeMode,
    readerFont: snapshot.readerFont,
    autoHideTabBar: snapshot.autoHideTabBar,
    aiSummary: snapshot.aiSummary,
    aiConfig: snapshot.aiConfig,
    collections: (snapshot.collections ?? []).map((c) => ({
      name: c.name,
      feedUrls: c.feedIds
        .map((fid) => snapshot.feeds.find((f) => f.id === fid)?.url)
        .filter((u): u is string => Boolean(u)),
    })),
  };
}

/** 编码成二维码文本：drift://migrate?d=<base64url> */
export function encodeMigrate(payload: MigratePayload): string {
  const json = JSON.stringify(payload);
  const encoded = base64UrlEncode(json);
  return `${SCHEME_PREFIX}${encoded}`;
}

function isMigratePayload(data: unknown): data is MigratePayload {
  const d = data as MigratePayload;
  return Boolean(d && d.v === 1 && d.app === 'drift' && Array.isArray(d.feeds));
}

/** 解析二维码/粘贴文本 → MigratePayload；非法时抛错 */
export function decodeMigrate(text: string): MigratePayload {
  const trimmed = text.trim();
  const candidate = trimmed.startsWith(SCHEME_PREFIX)
    ? trimmed.slice(SCHEME_PREFIX.length)
    : trimmed;
  // 兼容：可能直接是 JSON 文本（非 URL 包装）
  if (candidate.startsWith('{')) {
    const parsed = JSON.parse(candidate) as unknown;
    if (!isMigratePayload(parsed)) throw new Error('迁移数据格式不正确');
    return parsed;
  }
  const decoded = base64UrlDecode(candidate);
  const parsed = JSON.parse(decoded) as unknown;
  if (!isMigratePayload(parsed)) throw new Error('迁移数据格式不正确');
  return parsed;
}

// ---------- 二维码文本 ----------

/** 生成二维码文本（QRCode 组件直接渲染，不依赖 canvas/Buffer，RN 端可靠） */
export function toQRText(payload: MigratePayload): string {
  const text = encodeMigrate(payload);
  const bytes = utf8ToBytes(text).length;
  if (bytes > MAX_QR_BYTES) {
    throw new Error('订阅源过多，超出二维码容量，请改用 OPML 或 WebDAV 迁移');
  }
  return text;
}
