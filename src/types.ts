export type Feed = {
  id: string;
  title: string;
  url: string;
  siteUrl: string;
  description: string;
  color: string;
  addedAt: number;
  lastFetchedAt: number | null;
  error: string | null;
  categoryId?: string | null;
};

export type Category = {
  id: string;
  name: string;
  /** 用户选择的图标（Ionicons 名）；未选则按分类名自动推断 */
  icon?: string;
};

export type Article = {
  id: string;
  feedId: string;
  title: string;
  link: string;
  summary: string;
  content: string;
  author: string;
  publishedAt: number;
  cover: string | null;
  read: boolean;
  starred: boolean;
};

export type ReaderFont = 'small' | 'normal' | 'large';

export type Note = {
  id: string;
  articleId: string;
  articleTitle: string;
  feedTitle: string;
  text: string;
  createdAt: number;
};

/** 第三方 OpenAI 兼容 AI 服务配置（留空则用内置免费服务） */
export type AiConfig = {
  /** OpenAI 兼容接口地址，如 https://api.openai.com/v1/chat/completions */
  baseUrl: string;
  /** API Key，Bearer 鉴权；留空则不发送 Authorization */
  apiKey: string;
  /** 模型名，如 gpt-4o-mini */
  model: string;
};

export type AppState = {
  feeds: Feed[];
  articles: Article[];
  deletedFeedUrls: string[];
  themeMode: 'light' | 'dark' | 'system';
  readerFont: ReaderFont;
  seededAt: number;
  lastRefreshAt: number | null;
  categories?: Category[];
  notes?: Note[];
  autoHideTabBar?: boolean;
  /** 是否开启 AI 总结（文章要点由 AI 生成，失败回退本地） */
  aiSummary?: boolean;
  /** 第三方 OpenAI 兼容 AI 服务配置；未配置则用内置免费端点 */
  aiConfig?: AiConfig;
  /** 是否已播种过默认分类（文章/视频/音频/社交），只播种一次，避免覆盖用户自己的整理 */
  categoriesSeeded?: boolean;
};

export type TimelineFilter = 'all' | 'unread' | 'starred';