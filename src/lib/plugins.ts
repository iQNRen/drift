/**
 * 配置化插件：用户通过 JSON 规则扩展展示行为。
 * 受 RN 限制（无法热加载任意用户 JS），插件为「规则类」：标题重写、关键词隐藏。
 * 未来可扩展更多规则类型。
 */

import type { Plugin } from '../types';

export function activePlugins(plugins: Plugin[] | undefined): Plugin[] {
  return (plugins ?? []).filter((p) => p.enabled && p.kind);
}

/** 标题重写：按启用的 title_rewrite 插件依次替换 */
export function applyTitleRewrite(title: string, plugins: Plugin[] | undefined): string {
  let out = title;
  for (const p of activePlugins(plugins)) {
    if (p.kind === 'title_rewrite' && p.config?.from) {
      out = out.split(p.config.from).join(p.config.to ?? '');
    }
  }
  return out;
}

/** 是否隐藏：任一启用的 hide_keyword 插件命中标题（不区分大小写） */
export function shouldHideTitle(title: string, plugins: Plugin[] | undefined): boolean {
  for (const p of activePlugins(plugins)) {
    if (p.kind === 'hide_keyword' && p.config?.from) {
      if (title.toLowerCase().includes(p.config.from.toLowerCase())) return true;
    }
  }
  return false;
}
