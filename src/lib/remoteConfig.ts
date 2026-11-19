/**
 * 服务器驱动 UI（运行时远程配置）。
 * 从配置端点拉取 JSON，覆盖主题色 / 品牌信息 / 功能开关，应用内即时生效，无需发布 bundle。
 * 成功拉取后缓存到本地；失败时回退到上次缓存。
 *
 * 端点返回示例：
 * {
 *   "palette": { "accent": "#FF5A1F", "accentSoft": "#FFF0E7", "accentText": "#FFFFFF" },
 *   "brand":   { "name": "Drift", "tagline": "本地优先的 RSS 阅读器" },
 *   "features":{ "showAgent": true }
 * }
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Palette } from '../theme';

export type RemoteConfig = {
  palette?: Partial<Palette>;
  brand?: { name?: string; tagline?: string };
  features?: { showAgent?: boolean };
};

export type RemoteConfigCfg = { enabled: boolean; endpoint: string };

const CFG_KEY = 'drift.remoteCfg';
const CACHE_KEY = 'drift.remoteConfig';

let cfg: RemoteConfigCfg = { enabled: false, endpoint: '' };

export function getRemoteCfg(): RemoteConfigCfg {
  return cfg;
}

export async function loadRemoteCfg(): Promise<RemoteConfigCfg> {
  try {
    const raw = await AsyncStorage.getItem(CFG_KEY);
    if (raw) cfg = { enabled: false, endpoint: '', ...(JSON.parse(raw) as Partial<RemoteConfigCfg>) };
  } catch {
    // 忽略损坏配置
  }
  return cfg;
}

export async function saveRemoteCfg(next: RemoteConfigCfg) {
  cfg = { enabled: !!next.enabled, endpoint: (next.endpoint ?? '').trim() };
  try {
    await AsyncStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {
    // 持久化失败不阻塞
  }
}

/** 拉取远程配置；失败回退本地缓存 */
export async function fetchRemoteConfig(): Promise<RemoteConfig | null> {
  if (!cfg.enabled || !cfg.endpoint) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(cfg.endpoint, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as RemoteConfig;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data)).catch(() => undefined);
    return data;
  } catch {
    // 网络/解析失败：用上次缓存兜底
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      return raw ? (JSON.parse(raw) as RemoteConfig) : null;
    } catch {
      return null;
    }
  }
}
