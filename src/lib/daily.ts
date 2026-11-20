/**
 * 每日日报：聚合当天入库的文章（按 arrivedAt，与 RSS 原始发布日期无关），
 * 把每篇的核心知识点提取出来，按订阅源分组总结。
 * AI（用户配置了端点）优先生成整篇速览，失败回退本地知识点列表。
 */

import { aiDailyReport } from './ai';
import { extractKeyPoints } from './summarize';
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

/** 收集今天入库的文章，按订阅源分组（只含有文章的源，按入库时间倒序） */
export function collectTodayGroups(articles: Article[], feeds: Feed[]): DailyGroup[] {
  const start = startOfToday();
  const feedById = new Map(feeds.map((f) => [f.id, f]));
  const byFeed = new Map<string, Article[]>();
  articles.forEach((a) => {
    // “当日更新”看入库时间；旧数据没有 arrivedAt 时退回发布日期
    const arrived = a.arrivedAt ?? a.publishedAt;
    if (arrived < start) return;
    const list = byFeed.get(a.feedId) ?? [];
    list.push(a);
    byFeed.set(a.feedId, list);
  });
  return [...byFeed.entries()]
    .filter(([, items]) => items.length > 0)
    .map(([feedId, items]) => ({
      feed: feedById.get(feedId)!,
      items: items.sort((a, b) => (b.arrivedAt ?? b.publishedAt) - (a.arrivedAt ?? a.publishedAt)),
    }))
    .filter((g) => Boolean(g.feed))
    .sort((a, b) => b.items[0].publishedAt - a.items[0].publishedAt);
}

/** 单篇知识点：正文抽 1-2 句，太短退回摘要 */
function knowledgeOf(article: Article): string {
  const body = article.content || article.summary;
  const points = extractKeyPoints(body, 2);
  if (points.length > 0) return points.join(' ');
  return (article.summary || '').trim();
}

/** 每篇文章一行“标题 — 知识点” */
export function articleLine(article: Article): string {
  const knowledge = knowledgeOf(article);
  const knowledgeShort = knowledge.length > 90 ? `${knowledge.slice(0, 90)}…` : knowledge;
  return knowledgeShort
    ? `- ${article.title}：${knowledgeShort}`
    : `- ${article.title}`;
}

function buildContext(groups: DailyGroup[]): string {
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  const lines = groups.map((g) => {
    const items = g.items.slice(0, 8).map((a) => articleLine(a)).join('\n');
    return `【${g.feed.title}】\n${items}`;
  });
  return `今日新增 ${total} 篇文章，来自 ${groups.length} 个订阅源（已附每篇的核心知识点）：\n\n${lines.join(
    '\n\n'
  )}\n\n请基于这些知识点生成今日速览，突出真正有用的知识与结论。`;
}

/** 句子收尾统一成中文句号/去掉多余句号，便于拼接成连贯段落 */
function tidySentence(text: string): string {
  const trimmed = text.trim().replace(/[。.；;！!]+$/, '');
  return trimmed;
}

/** 本地兜底：报纸头版式汇总——导语、头条、分板块连贯叙述、收束 */
function fallbackContent(groups: DailyGroup[]): string {
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  const feedCount = groups.length;
  const lead = `今日共更新 ${total} 篇内容，来自 ${feedCount} 个订阅源。`;

  // 头条：最新入库的第一篇
  const headArticle = groups[0]?.items[0];
  const headSection = headArticle
    ? `【今日头条】\n《${headArticle.title}》——${tidySentence(knowledgeOf(headArticle))}。`
    : '';

  // 每个订阅源一个板块，知识点串成连贯叙述
  const sections = groups
    .map((g) => {
      const points = g.items
        .slice(0, 4)
        .map((a) => tidySentence(knowledgeOf(a)))
        .filter(Boolean);
      if (points.length === 0) return '';
      return `【${g.feed.title}】\n${g.feed.title}方面，${points.join('；')}。`;
    })
    .filter(Boolean)
    .join('\n\n');

  const tail = `以上就是今天全部内容的汇总，共 ${total} 篇，来自 ${feedCount} 个订阅源。`;
  return [lead, headSection, sections, tail].filter(Boolean).join('\n\n');
}

/** 生成今日日报（AI 优先，失败回退本地知识点列表） */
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
  return aiUsed ? base : { ...base, note: 'AI 生成失败，已回退为知识点列表' };
}
