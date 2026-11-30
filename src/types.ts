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
  /** 置顶：排序时优先显示（Folo 置顶订阅源） */
  pinned?: boolean;
};

export type Category = {
  id: string;
  name: string;
  /** 用户选择的图标（Ionicons 名）；未选则按分类名自动推断 */
  icon?: string;
  /** 所属分类组（大类）id；null/缺省 = 未分组 */
  groupId?: string | null;
};

/** 分类组（大类）：把多个分类归拢到一个分组下，便于管理大量分类 */
export type CategoryGroup = {
  id: string;
  name: string;
};

/** 自定义列表（收藏集）：用户把若干订阅源分组，一键在时间线里过滤查看 */
export type Collection = {
  id: string;
  name: string;
  /** 收藏集内的订阅源 id 列表 */
  feedIds: string[];
  createdAt: number;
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
  /** 最近一次阅读时间戳（打开文章时记录，供协同过滤/画像时间加权） */
  readAt?: number;
  /** 初次入库时间（“当日更新”按这个算，与 RSS 原始发布日期无关） */
  arrivedAt?: number;
  /** 阅读进度（0-1，滚动位置），重开文章时恢复 */
  readProgress?: number;
  /** 收藏后归档（默认 false，不占「全部」列表） */
  archived?: boolean;
};

export type ReaderFont = 'small' | 'normal' | 'large';

export type Avatar = {
  emoji: string;
  /** 头像底色（hex） */
  color: string;
};

export type Note = {
  id: string;
  articleId: string;
  articleTitle: string;
  feedTitle: string;
  text: string;
  createdAt: number;
  /** 笔记自定义分类（指向 noteCategories） */
  categoryId?: string | null;
  /** 归档（默认 false） */
  archived?: boolean;
};

/** 回收站条目：删除的收藏文章或笔记快照，可恢复或彻底删除 */
export type TrashItem = {
  id: string;
  kind: 'article' | 'note';
  /** kind=article 时的文章快照（恢复时重新星标） */
  article?: Article;
  /** kind=note 时的笔记快照（恢复时重新插入） */
  note?: Note;
  deletedAt: number;
};

/** AI 每日日报：按天聚合各订阅源当天更新的速览 */
export type DailyReport = {
  id: string;
  /** YYYY-MM-DD，按本地时区 */
  date: string;
  generatedAt: number;
  title: string;
  content: string;
  feedCount: number;
  articleCount: number;
  /** 非 AI 生成时的说明（如回退标题列表） */
  note?: string;
};

/** 按天聚合的使用统计（活跃时长/阅读/刷新） */
export type UsageStat = {
  /** YYYY-MM-DD，本地时区 */
  date: string;
  /** 活跃使用时长（毫秒） */
  openMs: number;
  /** 打开文章次数 */
  readCount: number;
  /** 刷新次数 */
  refreshCount: number;
};

/** 应用内通知类型（纯本地汇总，可生成文本分享到微信/飞书/Telegram） */
export type AppNotificationKind = 'new_articles' | 'daily' | 'system';

export type AppNotification = {
  id: string;
  kind: AppNotificationKind;
  title: string;
  body: string;
  /** 关联文章（点击跳转） */
  link?: string;
  createdAt: number;
  read: boolean;
};

/** 配置化插件类型：用户通过 JSON 规则扩展展示行为（非任意代码，RN 无法热加载） */
export type PluginKind = 'title_rewrite' | 'hide_keyword';

export type Plugin = {
  id: string;
  name: string;
  desc: string;
  kind: PluginKind;
  enabled: boolean;
  config: { from: string; to: string };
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

/** AI 助手聊天消息（持久化到会话） */
export type AgentChatMsg = {
  id: string;
  role: 'user' | 'agent';
  text: string;
  ts: number;
  articles?: { id: string; title: string; feedTitle: string; time: string }[];
  /** 用户发送的图片（base64 dataUrl，走多模态） */
  image?: string;
};

/** AI 助手聊天会话（多会话，可新建/切换/删除） */
export type AgentChatSession = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: AgentChatMsg[];
};

/** 第三方通知推送渠道 */
export type NotifyChannel = 'telegram' | 'feishu' | 'wechat';
/** 微信渠道实现：个人微信无公开 API，用 Server酱 / PushPlus 服务号中转 */
export type NotifyWechatProvider = 'serverchan' | 'pushplus';

export type NotifyChannelConfig = {
  channel: NotifyChannel;
  enabled: boolean;
  /** Telegram：bot token（机器人 @xxx 提供的 token） */
  botToken?: string;
  /** Telegram：接收 chat_id（可手动获取，或用 getUpdates 拿到） */
  chatId?: string;
  /** 飞书：自定义机器人 Webhook 地址 */
  webhook?: string;
  /** 微信：Server酱 SendKey 或 PushPlus token */
  sendKey?: string;
  /** 微信：使用哪种服务 */
  provider?: NotifyWechatProvider;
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
  /** 自定义强调色（hex，null/缺省 = 跟随主题默认） */
  accentColor?: string;
  /** 搜索历史（最近 6 条） */
  searchHistory?: string[];
  /** 自定义头像（emoji + 底色），null = 画像图标 */
  avatar?: Avatar | null;
  /** 自定义名字（覆盖身份卡标题） */
  userName?: string;
  /** 是否开启 AI 总结（文章要点由 AI 生成，失败回退本地） */
  aiSummary?: boolean;
  /** 第三方 OpenAI 兼容 AI 服务配置；未配置则用内置免费端点 */
  aiConfig?: AiConfig;
  /** 是否已播种过默认分类（文章/视频/音频/社交），只播种一次，避免覆盖用户自己的整理 */
  categoriesSeeded?: boolean;
  /** AI 每日日报（最多保留最近 30 天） */
  dailyReports?: DailyReport[];
  /** 应用内通知中心（最多保留最近 100 条） */
  notifications?: AppNotification[];
  /** 配置化插件 */
  plugins?: Plugin[];
  /** AI 助手聊天会话（多会话持久化） */
  agentSessions?: AgentChatSession[];
  /** 当前激活的聊天会话 id */
  activeAgentSessionId?: string | null;
  /** 第三方通知推送渠道配置（用户自配，纯本地发送） */
  notifyChannels?: NotifyChannelConfig[];
  /** 回收站：删除的收藏文章/笔记，可恢复 */
  trash?: TrashItem[];
  /** 按天聚合的使用统计 */
  usageStats?: UsageStat[];
  /** 笔记自定义分类（独立于订阅源分类） */
  noteCategories?: Category[];
  /** 自定义列表（收藏集） */
  collections?: Collection[];
  /** 分类组（大类） */
  categoryGroups?: CategoryGroup[];
};

export type TimelineFilter = 'all' | 'unread' | 'starred';