import type { Article, Feed } from '../types';
import { relativeTime } from './format';
import { extractKeyPoints } from './summarize';

export type AgentArticleRef = {
  id: string;
  title: string;
  feedTitle: string;
  time: string;
};

export type AgentReply = {
  text: string;
  articles?: AgentArticleRef[];
};

export type AgentContext = {
  articles: Article[];
  feeds: Feed[];
  markAllRead: () => void;
  addFeed: (url: string) => Promise<void>;
  refreshAll: () => Promise<void>;
  backup: () => Promise<string>;
  restore: () => Promise<string>;
};

const ALIASES: { keys: string[]; url: string; label: string }[] = [
  { keys: ['少数派', 'sspai'], url: 'https://sspai.com/feed', label: '少数派' },
  {
    keys: ['阮一峰', 'ruanyifeng'],
    url: 'https://www.ruanyifeng.com/blog/atom.xml',
    label: '阮一峰的网络日志',
  },
  { keys: ['hacker news', 'hn'], url: 'https://hnrss.org/frontpage', label: 'Hacker News' },
  {
    keys: ['the verge', 'verge'],
    url: 'https://www.theverge.com/rss/index.xml',
    label: 'The Verge',
  },
  { keys: ['36氪', '36kr'], url: 'https://36kr.com/feed', label: '36 氪' },
  { keys: ['v2ex'], url: 'https://www.v2ex.com/index.xml', label: 'V2EX' },
];

export const AGENT_WELCOME = `我是 Drift 助手。

可以帮你查未读、搜索文章、总结要点、添加订阅，或者把数据备份到坚果云。所有操作只发生在 Drift 里面。`;

export const AGENT_HELP = `我能做这些：
· 未读概览 —— 还剩多少、最近更新
· 搜索 苹果 —— 按标题、摘要、作者搜
· 总结 —— 当前最新一篇的要点
· 添加 少数派 / 发我 RSS 地址
· 备份到坚果云 / 从云端恢复
· 全部标为已读`;

export const AGENT_QUICK = [
  '未读概览',
  '总结最新 3 篇',
  '搜索 AI',
  '添加 少数派',
  '备份到坚果云',
];

function feedTitleOf(ctx: AgentContext, id: string): string {
  return ctx.feeds.find((feed) => feed.id === id)?.title ?? '未知订阅源';
}

function toRef(ctx: AgentContext, article: Article): AgentArticleRef {
  return {
    id: article.id,
    title: article.title,
    feedTitle: feedTitleOf(ctx, article.feedId),
    time: relativeTime(article.publishedAt),
  };
}

function searchQuery(input: string): string {
  const match = input.match(
    /(?:搜索|搜一下|找一找|找|查一下|查|关于|看看)\s*[「『"']?([^」』"'\n]+)[」』"']?/
  );
  if (match) return match[1].trim();
  return input.replace(/[?？。!！,，]/g, '').trim();
}

function matchArticles(ctx: AgentContext, query: string): Article[] {
  const q = query.toLowerCase();
  if (!q) return [];
  return ctx.articles
    .filter((article) => {
      const title = feedTitleOf(ctx, article.feedId);
      return (
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.author.toLowerCase().includes(q) ||
        title.toLowerCase().includes(q)
      );
    })
    .slice(0, 5);
}

function overview(ctx: AgentContext): string {
  const unread = ctx.articles.filter((article) => !article.read);
  const starred = ctx.articles.filter((article) => article.starred);
  const latest = ctx.articles[0];
  const lines = [
    `${ctx.feeds.length} 个订阅源，${unread.length} 篇未读，${starred.length} 篇收藏。`,
  ];
  if (latest) {
    lines.push(
      `最近更新：《${latest.title}》 · ${feedTitleOf(ctx, latest.feedId)} · ${relativeTime(
        latest.publishedAt
      )}`
    );
  }
  if (unread.length > 0) {
    lines.push(`未读里最新的是：《${unread[0].title}》`);
  }
  return lines.join('\n');
}

function summarize(ctx: AgentContext, input: string): AgentReply {
  const wantsToday = /(今天|今日|最新|最近)/.test(input);
  if (wantsToday && /(3|三)/.test(input)) {
    const latest = ctx.articles.slice(0, 3);
    if (latest.length === 0) return { text: '现在还没有文章可以总结。' };
    const blocks = latest.map((article) => {
      const points = extractKeyPoints(article.content || article.summary, 1);
      return `《${article.title}》\n${points[0] ?? '内容太短，暂时抽不出要点。'}`;
    });
    return {
      text: `最新 ${latest.length} 篇的要点：\n\n${blocks.join('\n\n')}`,
      articles: latest.map((article) => toRef(ctx, article)),
    };
  }

  const keyword = input.match(/(?:总结|摘要|提炼)\s*[「『"']?([^」』"'\n]+)[」』"']?/)?.[1]?.trim();
  let target = ctx.articles[0];
  if (keyword && keyword.length > 1) {
    const hits = matchArticles(ctx, keyword);
    if (hits.length > 0) target = hits[0];
  }
  if (!target) return { text: '现在还没有文章可以总结。' };

  const points = extractKeyPoints(target.content || target.summary, 3);
  if (points.length === 0) {
    return { text: `《${target.title}》内容偏短，建议直接点开阅读。`, articles: [toRef(ctx, target)] };
  }
  return {
    text: `《${target.title}》的要点：\n${points.map((p, i) => `${i + 1}. ${p}`).join('\n')}`,
    articles: [toRef(ctx, target)],
  };
}

export async function runAgent(input: string, ctx: AgentContext): Promise<AgentReply> {
  const text = input.trim();
  if (!text) return { text: AGENT_HELP };
  const lower = text.toLowerCase();

  if (/(帮助|你能做什么|怎么用|help)/.test(lower)) {
    return { text: AGENT_HELP };
  }

  if (/(备份|坚果云|webdav|上传)/.test(lower)) {
    try {
      return { text: await ctx.backup() };
    } catch (error) {
      return { text: error instanceof Error ? error.message : '备份失败，稍后再试。' };
    }
  }

  if (/(恢复|下载备份|拉回|还原)/.test(lower)) {
    try {
      return { text: await ctx.restore() };
    } catch (error) {
      return { text: error instanceof Error ? error.message : '恢复失败，稍后再试。' };
    }
  }

  if (/(全部标为已读|全部已读|清除未读|都读完了)/.test(text)) {
    const count = ctx.articles.filter((article) => !article.read).length;
    ctx.markAllRead();
    return { text: count > 0 ? `已把 ${count} 篇标为已读。` : '现在没有未读文章。' };
  }

  const url = text.match(/https?:\/\/\S+/i)?.[0];
  if (url) {
    try {
      await ctx.addFeed(url);
      return { text: `已添加 ${url}。下拉时间线或让我刷新来抓取文章。` };
    } catch (error) {
      return { text: `添加失败：${error instanceof Error ? error.message : '地址不可用'}` };
    }
  }

  if (/(添加|订阅)/.test(text)) {
    const alias = ALIASES.find((item) => item.keys.some((key) => lower.includes(key)));
    if (!alias) {
      return { text: '告诉我要订阅的 RSS 地址，例如 https://sspai.com/feed，或者说「添加 少数派」。' };
    }
    try {
      await ctx.addFeed(alias.url);
      return { text: `已添加「${alias.label}」。下拉时间线或让我刷新来抓取文章。` };
    } catch (error) {
      return { text: `添加失败：${error instanceof Error ? error.message : '地址不可用'}` };
    }
  }

  if (/(总结|摘要|要点|提炼)/.test(text)) {
    return summarize(ctx, text);
  }

  if (/(刷新|抓取|同步一下|更新文章)/.test(text)) {
    try {
      await ctx.refreshAll();
      return { text: '已触发同步，抓取完成后时间线会更新。' };
    } catch {
      return { text: '同步失败，检查网络或订阅地址后再试。' };
    }
  }

  if (/(未读|概览|统计|多少|情况)/.test(text)) {
    return { text: overview(ctx) };
  }

  const query = searchQuery(text);
  if (query) {
    const hits = matchArticles(ctx, query);
    if (hits.length > 0) {
      return {
        text: `找到 ${hits.length} 篇与「${query}」相关的文章：`,
        articles: hits.map((article) => toRef(ctx, article)),
      };
    }
    return { text: `没有找到与「${query}」相关的文章。可以换个关键词，或者先同步一次。` };
  }

  return { text: AGENT_HELP };
}