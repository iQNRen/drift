/**
 * AI 每日日报：聚合各订阅源当天更新的文章，调用 AI 生成今日速览，
 * 失败时回退为本地标题列表。纯本地生成，无后台定时任务（app 打开时补生成）。
 */

import { aiDailyReport } from './ai';
import type { Article, DailyReport, Feed } from '../types';

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 本地时区的今天 YYYY-MM-DD */
export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export type DailyGroup = {
  feed: Feed;
  items: Article[];
};

/** 收集今天（本地时区）新增的文章，按订阅源分组（只含有文章的源，按更新时间倒序） */
export function collectTodayGroups(articles: Article[], feeds: Feed[]): DailyGroup[] {
  const start = startOfToday();
  const feedById = new Map(feeds.map((f) => [f.id, f]));
  const byFeed = new Map<string, Article[]>();
  articles.forEach((a) => {
    if (a.publishedAt < start) return;
    const list = byFeed.get(a.feedId) ?? [];
    list.push(a);
    byFeed.set(a.feedId, list);
  });
  return [...byFeed.entries()]
    .filter(([, items]) => items.length > 0)
    .map(([feedId, items]) => ({
      feed: feedById.get(feedId)!,
      items: items.sort((a, b) => b.publishedAt - a.publishedAt),
    }))
    .filter((g) => Boolean(g.feed))
    .sort((a, b) => b.items[0].publishedAt - a.items[0].publishedAt);
}

function buildContext(groups: DailyGroup[]): string {
  const lines = groups.map((g) => {
    const titles = g.items.slice(0, 8).map((a) => a.title).join('\n');
    return `【${g.feed.title}】\n${titles}`;
  });
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  return `今日新增 ${total} 篇文章，来自 ${groups.length} 个订阅源：\n\n${lines.join('\n\n')}\n\n请生成今日速览。`;
}

function fallbackContent(groups: DailyGroup[]): string {
  return groups
    .map((g) => {
      const titles = g.items.slice(0, 3).map((a) => `- ${a.title}`).join('\n');
      return `【${g.feed.title}】\n${titles}`;
    })
    .join('\n\n');
}

/** 生成今日日报（AI 优先，失败回退本地列表） */
export async function generateDaily(articles: Article[], feeds: Feed[]): Promise<DailyReport> {
  const groups = collectTodayGroups(articles, feeds);
  const articleCount = groups.reduce((sum, g) => sum + g.items.length, 0);
  const date = todayKey();

  let content: string;
  let aiUsed = true;
  try {
    content = await aiDailyReport(buildContext(groups));
    if (!content || content.length < 4) throw new Error('empty');
  } catch {
    content = fallbackContent(groups);
    aiUsed = false;
  }

  const base = {
    id: `daily-${date}`,
    date,
    generatedAt: Date.now(),
    title: `${date} · ${groups.length} 源 · ${articleCount} 篇`,
    content,
    feedCount: groups.length,
    articleCount,
  };
  return aiUsed ? base : { ...base, note: 'AI 生成失败，已回退为标题列表' };
}
