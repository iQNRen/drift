/**
 * 轻量自建监控：APM 埋点 + 日志 + 崩溃上报。
 * - 上报目标：一个 POST JSON 端点（endpoint），body 为事件数组：
 *     [{ ts, type, name?, durationMs?, message?, stack?, ...meta, appVersion, platform }]
 * - 事件先入 AsyncStorage 队列，批量上报；失败保留重试；队列上限 200 条，超出丢最旧。
 * - 崩溃：安装全局 JS 错误处理器（RN ErrorUtils + web error/unhandledrejection）。
 * - 用法：
 *     initMonitoring();                       // App 启动时一次
 *     logEvent('article_open', { id });       // 普通埋点
 *     const done = startPerf('ai_request');   // APM 计时
 *     ... done({ ok: true });
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const QUEUE_KEY = 'drift.monitoring.queue';
const CFG_KEY = 'drift.monitoring.cfg';
const MAX_QUEUE = 200;

export type MonitoringCfg = { enabled: boolean; endpoint: string };

type EventItem = {
  ts: number;
  type: string;
  appVersion: string;
  platform: string;
  [key: string]: unknown;
};

let cfg: MonitoringCfg = { enabled: false, endpoint: '' };
let queue: EventItem[] = [];
let flushing = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let inited = false;

const appVersion = Constants.expoConfig?.version ?? '1.0.0';

export function getMonitoringCfg(): MonitoringCfg {
  return cfg;
}

export async function loadMonitoringCfg(): Promise<MonitoringCfg> {
  try {
    const raw = await AsyncStorage.getItem(CFG_KEY);
    if (raw) cfg = { enabled: false, endpoint: '', ...(JSON.parse(raw) as Partial<MonitoringCfg>) };
  } catch {
    // 忽略损坏配置
  }
  return cfg;
}

export async function saveMonitoringCfg(next: MonitoringCfg) {
  cfg = { enabled: !!next.enabled, endpoint: (next.endpoint ?? '').trim() };
  try {
    await AsyncStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {
    // 持久化失败不阻塞
  }
  if (!cfg.enabled) queue = [];
  else flush();
}

/** 普通事件埋点 */
export function logEvent(type: string, meta: Record<string, unknown> = {}) {
  if (!cfg.enabled || !cfg.endpoint) return;
  queue.push({ ts: Date.now(), type, appVersion, platform: Platform.OS, ...meta });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  persistQueue();
  scheduleFlush();
}

/** 崩溃上报 */
export function reportCrash(error: unknown, context: Record<string, unknown> = {}) {
  const e = error instanceof Error ? error : new Error(String(error));
  logEvent('crash', {
    name: e.name,
    message: e.message,
    stack: e.stack ?? '',
    ...context,
  });
}

/** APM 计时：返回结束函数，调用时上报耗时 */
export function startPerf(name: string): (meta?: Record<string, unknown>) => void {
  const t0 = Date.now();
  return (meta: Record<string, unknown> = {}) =>
    logEvent('perf', { name, durationMs: Date.now() - t0, ...meta });
}

/** 安装全局崩溃处理器（只在已启用时生效，幂等） */
export function initMonitoring() {
  if (inited) return;
  inited = true;
  if (!cfg.enabled) return;

  if (Platform.OS !== 'web' && typeof ErrorUtils !== 'undefined') {
    const original = ErrorUtils.getGlobalHandler?.();
    ErrorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      reportCrash(error, { isFatal: !!isFatal });
      original?.(error, isFatal);
    });
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (ev) => {
      reportCrash(ev.error ?? ev.message);
    });
    window.addEventListener('unhandledrejection', (ev) => {
      reportCrash(ev.reason);
    });
  }
}

/** 立即尝试上报队列（App 启动 / 联网时调用） */
export async function flush() {
  if (flushing || !cfg.enabled || !cfg.endpoint || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice();
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batch),
    });
    if (res.ok) {
      queue = queue.slice(batch.length);
      persistQueue();
    }
    // 失败则保留队列，下次重试
  } catch {
    // 网络异常保留队列
  } finally {
    flushing = false;
  }
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flush();
  }, 5000);
}

function persistQueue() {
  AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue)).catch(() => undefined);
}

/** 启动时恢复队列（App 启动调用一次） */
export async function restoreQueue() {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (raw) queue = (JSON.parse(raw) as EventItem[]).slice(-MAX_QUEUE);
  } catch {
    queue = [];
  }
}
