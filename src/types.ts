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
  /** 是否已播种过默认分类（文章/视频/音频/社交），只播种一次，避免覆盖用户自己的整理 */
  categoriesSeeded?: boolean;
};

export type TimelineFilter = 'all' | 'unread' | 'starred';