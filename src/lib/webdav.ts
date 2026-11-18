import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_WEBDAV,
  encodeBase64,
  joinUrl,
  mergeBackup,
  normalizeBaseUrl,
  normalizePath,
  parseBackup,
  type BackupPayload,
  type WebDavConfig,
} from './webdav-core';

export {
  DEFAULT_WEBDAV,
  encodeBase64,
  joinUrl,
  mergeBackup,
  normalizeBaseUrl,
  normalizePath,
  parseBackup,
};
export type { BackupPayload, WebDavConfig };

const CONFIG_KEY = 'drift_webdav_v1';

function authHeader(config: WebDavConfig): string {
  return `Basic ${encodeBase64(`${config.username}:${config.password}`)}`;
}

async function request(
  config: WebDavConfig,
  url: string,
  init: RequestInit,
  timeoutMs = 20000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: authHeader(config),
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('连接超时，检查服务器地址或网络');
    }
    throw new Error('网络不可达，检查 WebDAV 地址');
  } finally {
    clearTimeout(timer);
  }
}

function statusError(status: number): string | null {
  if (status === 401) return '账号或密码不正确';
  if (status === 403) return '没有访问权限，请检查目录授权';
  if (status === 404) return '云端路径不存在';
  if (status === 507) return '云端空间不足';
  if (status >= 400) return `服务器返回 ${status}`;
  return null;
}

export async function testConnection(config: WebDavConfig): Promise<void> {
  const url = normalizeBaseUrl(config.baseUrl);
  if (!url) throw new Error('请填写 WebDAV 服务器地址');
  if (!config.username) throw new Error('请填写用户名');
  const res = await request(config, url, { method: 'PROPFIND', headers: { Depth: '0' } });
  if (res.status === 401 || res.status === 403) throw new Error('账号或密码不正确');
  if (res.status >= 400 && res.status !== 405) {
    throw new Error(statusError(res.status) ?? '无法连接 WebDAV');
  }
}

async function ensureDirectories(config: WebDavConfig, path: string): Promise<void> {
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  let current = '';
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    const res = await request(config, joinUrl(config.baseUrl, current), { method: 'MKCOL' });
    if (res.status >= 400 && res.status !== 405 && res.status !== 409) {
      const message = statusError(res.status);
      if (message) throw new Error(`无法创建目录 ${part}：${message}`);
    }
  }
}

export async function uploadBackup(config: WebDavConfig, payload: BackupPayload): Promise<void> {
  if (!config.baseUrl.trim()) throw new Error('请填写 WebDAV 服务器地址');
  const path = normalizePath(config.path);
  await ensureDirectories(config, path);
  const res = await request(config, joinUrl(config.baseUrl, path), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const message = res.ok ? null : statusError(res.status);
  if (message) throw new Error(`上传失败：${message}`);
}

export async function downloadBackup(config: WebDavConfig): Promise<BackupPayload> {
  if (!config.baseUrl.trim()) throw new Error('请填写 WebDAV 服务器地址');
  const res = await request(config, joinUrl(config.baseUrl, normalizePath(config.path)), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404) throw new Error('云端还没有备份文件');
  const message = res.ok ? null : statusError(res.status);
  if (message) throw new Error(`恢复失败：${message}`);
  return parseBackup(await res.text());
}

export async function loadWebDavConfig(): Promise<WebDavConfig> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_WEBDAV;
    const parsed = JSON.parse(raw) as Partial<WebDavConfig>;
    return {
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
      username: typeof parsed.username === 'string' ? parsed.username : '',
      password: typeof parsed.password === 'string' ? parsed.password : '',
      path: typeof parsed.path === 'string' ? parsed.path : DEFAULT_WEBDAV.path,
      autoSync: parsed.autoSync === true,
    };
  } catch {
    return DEFAULT_WEBDAV;
  }
}

export async function saveWebDavConfig(config: WebDavConfig): Promise<void> {
  try {
    await AsyncStorage.setItem(
      CONFIG_KEY,
      JSON.stringify({
        baseUrl: normalizeBaseUrl(config.baseUrl),
        username: config.username,
        password: config.password,
        path: normalizePath(config.path),
        autoSync: config.autoSync,
      })
    );
  } catch {
    // 配置保存失败不阻塞同步操作
  }
}

export type SyncOutcome = {
  merged: BackupPayload;
  addedFeeds: number;
  newArticles: number;
  changedFlags: number;
  uploaded: boolean;
};

export async function syncWithCloud(
  config: WebDavConfig,
  local: BackupPayload
): Promise<SyncOutcome> {
  let remote: BackupPayload | null = null;
  try {
    remote = await downloadBackup(config);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (!message.includes('还没有备份')) throw error;
  }

  const merged = remote ? mergeBackup(local, remote) : local;
  const localById = new Map(local.articles.map((article) => [article.id, article]));
  let newArticles = 0;
  let changedFlags = 0;

  merged.articles.forEach((article) => {
    const existing = localById.get(article.id);
    if (!existing) {
      newArticles += 1;
    } else if (existing.read !== article.read || existing.starred !== article.starred) {
      changedFlags += 1;
    }
  });

  const addedFeeds = Math.max(0, merged.feeds.length - local.feeds.length);
  const changed = !remote || addedFeeds > 0 || newArticles > 0 || changedFlags > 0;
  if (changed) {
    await uploadBackup(config, merged);
  }

  return { merged, addedFeeds, newArticles, changedFlags, uploaded: changed };
}