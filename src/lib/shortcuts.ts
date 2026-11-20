import { useEffect } from 'react';

/**
 * 极简快捷键事件总线（web 端）：
 * App 的全局 keydown 监听把按键翻译成命令名 emit，各页面用 useShortcut 订阅。
 * 原生端没有键盘，emit 无人订阅时是 no-op。
 */

type Handler = () => void;

const listeners = new Map<string, Set<Handler>>();

export function emitShortcut(name: string): void {
  listeners.get(name)?.forEach((handler) => handler());
}

export function useShortcut(name: string, handler: Handler): void {
  useEffect(() => {
    let set = listeners.get(name);
    if (!set) {
      set = new Set();
      listeners.set(name, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }, [name, handler]);
}
