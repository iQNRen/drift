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

export type AppState = {
  feeds: Feed[];
  articles: Article[];
  themeMode: 'light' | 'dark' | 'system';
  seededAt: number;
  lastRefreshAt: number | null;
};

export type TimelineFilter = 'all' | 'unread' | 'starred';