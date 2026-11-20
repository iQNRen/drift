/**
 * Agent 接入：Drift 暴露能力清单，供其他 agent（如 Claude / WorkBuddy / 其他 AI 助手）
 * 读取并理解 Drift 提供的数据与工具。
 *
 * 诚实边界：纯本地 app 无法被其他 agent「实时操作」（需 app 前台 + 网络可达 + 无云端桥）。
 * 当前提供能力清单 + 数据摘要，供 agent 读取；实时操作通道依赖未来的云端后端。
 */

import type { Article, Category, DailyReport, Feed } from '../types';

type CapabilityState = {
  feeds: Feed[];
  articles: Article[];
  categories?: Category[];
  dailyReports?: DailyReport[];
};

export function buildAgentCapabilities(state: CapabilityState): Record<string, unknown> {
  const unread = state.articles.filter((a) => !a.read).length;
  return {
    $schema: 'drift/agent-capabilities@1',
    app: 'drift',
    version: 1,
    description: 'Drift 本地 RSS 阅读器的 Agent 接入能力清单（只读摘要，实时操作需云端后端）',
    realtime: false,
    data: {
      feedCount: state.feeds.length,
      articleCount: state.articles.length,
      unreadCount: unread,
      starredCount: state.articles.filter((a) => a.starred).length,
      categoryCount: (state.categories ?? []).length,
      dailyReportCount: (state.dailyReports ?? []).length,
    },
    tools: [
      {
        name: 'list_feeds',
        description: '列出所有订阅源（标题 / URL / 分类）',
        params: [],
      },
      {
        name: 'list_articles',
        description: '列出文章，可按 源 / 未读 / 收藏 过滤',
        params: [
          { name: 'filter', type: 'string', values: ['all', 'unread', 'starred'] },
          { name: 'feedId', type: 'string', optional: true },
          { name: 'limit', type: 'number', optional: true },
        ],
      },
      {
        name: 'count_unread',
        description: '未读文章数',
        params: [],
      },
      {
        name: 'get_daily_report',
        description: '最近一期 AI 每日日报',
        params: [],
      },
    ],
  };
}

export function capabilityJson(state: CapabilityState): string {
  return JSON.stringify(buildAgentCapabilities(state), null, 2);
}
