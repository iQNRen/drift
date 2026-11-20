import type { Article, Feed } from '../types';
import { agentReply } from './ai';
import { relativeTime } from './format';
import { t, type I18nKey } from './i18n';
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

// 欢迎语与兜底帮助直接取 i18n；快捷指令用 key，由界面渲染时 t() 翻译
export const AGENT_QUICK: I18nKey[] = [
  'agent.quickOverview',
  'agent.quickSummarize3',
  'agent.quickSearch',
  'agent.quickAddSspai',
  'agent.quickBackup',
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

export async function runAgent(
  input: string,
  ctx: AgentContext,
  imageData?: string
): Promise<AgentReply> {
  const text = input.trim();
  if (!text && !imageData) return { text: t('agent.helpText') };
  const lower = text.toLowerCase();

  // 自由提问兜底：交给 AI（配置了第三方服务或内置免费端点），失败回退帮助
  const aiFallback = async (): Promise<AgentReply> => {
    try {
      const answer = await agentReply(text || '请描述这张图片。', contextSummary(ctx), imageData);
      if (answer.trim()) return { text: answer };
    } catch {
      // 落到帮助
    }
    return { text: t('agent.helpText') };
  };

  // 携带图片时无法走内置文本规则，直接交给 AI 理解
  if (imageData) return aiFallback();

  if (/(帮助|你能做什么|怎么用|help)/.test(lower)) {
    return { text: t('agent.helpText') };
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
    return aiFallback();
  }

  return aiFallback();
}

/** 生成当前 Drift 状态摘要，供 AI 自由提问时作为上下文 */
function contextSummary(ctx: AgentContext): string {
  const unread = ctx.articles.filter((article) => !article.read);
  const latest = ctx.articles
    .slice(0, 5)
    .map((article) => `《${article.title}》· ${feedTitleOf(ctx, article.feedId)}`);
  const lines = [`订阅源 ${ctx.feeds.length} 个，未读 ${unread.length} 篇。`];
  if (latest.length > 0) lines.push(`最近文章：\n${latest.join('\n')}`);
  return lines.join('\n');
}