import type { Article, Category, Feed } from '../types';

const HOUR = 3600 * 1000;
const now = Date.now();

/** 默认分类（参考 Folo 的内容分区：文章 / 视频 / 音频 / 社交），首次启动或老数据迁移时播种 */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-article', name: '文章' },
  { id: 'cat-video', name: '视频' },
  { id: 'cat-audio', name: '音频' },
  { id: 'cat-social', name: '社交' },
];

export const seedFeeds: Feed[] = [
  {
    id: 'seed-sspai',
    title: '少数派',
    url: 'https://sspai.com/feed',
    siteUrl: 'https://sspai.com',
    description: '高效工作，品质生活',
    color: '#FF5A1F',
    addedAt: now - HOUR * 240,
    lastFetchedAt: now - HOUR * 2,
    error: null,
    categoryId: 'cat-article',
  },
  {
    id: 'seed-ruanyf',
    title: '阮一峰的网络日志',
    url: 'https://www.ruanyifeng.com/blog/atom.xml',
    siteUrl: 'https://www.ruanyifeng.com/blog/',
    description: '科技爱好者周刊与技术随笔',
    color: '#2F6FEB',
    addedAt: now - HOUR * 200,
    lastFetchedAt: now - HOUR * 5,
    error: null,
    categoryId: 'cat-article',
  },
  {
    id: 'seed-hn',
    title: 'Hacker News',
    url: 'https://hnrss.org/frontpage',
    siteUrl: 'https://news.ycombinator.com',
    description: 'Top stories from the hacker community',
    color: '#2FB344',
    addedAt: now - HOUR * 160,
    lastFetchedAt: now - HOUR * 1,
    error: null,
    categoryId: 'cat-article',
  },
  {
    id: 'seed-verge',
    title: 'The Verge',
    url: 'https://www.theverge.com/rss/index.xml',
    siteUrl: 'https://www.theverge.com',
    description: 'Technology, science, art, and culture',
    color: '#8B5CF6',
    addedAt: now - HOUR * 120,
    lastFetchedAt: now - HOUR * 8,
    error: null,
    categoryId: 'cat-article',
  },
];

type SeedInput = {
  feedId: string;
  hoursAgo: number;
  title: string;
  author: string;
  summary: string;
  paragraphs: string[];
  read?: boolean;
  starred?: boolean;
};

const inputs: SeedInput[] = [
  {
    feedId: 'seed-sspai',
    hoursAgo: 1.5,
    title: '把 RSS 重新捡起来：信息流应该由你自己编排',
    author: '张一鸣',
    summary:
      '算法推荐把注意力卖给了广告主，而 RSS 把选择权还给了读者。这篇文章聊聊为什么越来越多人重新用回 RSS，以及一套可持续的订阅习惯。',
    paragraphs: [
      '过去十年，我们习惯了打开一个 App 就能看到「为你推荐」。推荐系统确实高效，但它优化的目标从来不是你的长期收益，而是停留时长与广告转化。RSS 的逻辑正好相反：你主动选择信源，内容按时间排好，没有插入广告，也没有猜你喜欢。',
      '重新用回 RSS 之后，我做的第一件事是把订阅源删到只剩十二个。信息摄入的关键不是「看得更多」，而是「看得更准」。一个稳定的订阅列表，应该像一份你自己编辑的杂志目录。',
      '第二件事是关闭未读计数。RSS 最大的心理负担来自那个不断上涨的数字，而它其实毫无意义。现在我只在通勤和午休时各看一次，看完就清空。',
      '工具只是媒介。真正重要的是，你是否还保留着「主动寻找信息」的能力。',
    ],
    starred: true,
  },
  {
    feedId: 'seed-sspai',
    hoursAgo: 6,
    title: '我的 2026 年移动端工具箱：少而精的 9 个应用',
    author: '少数派编辑部',
    summary: '一年只留九个应用，是刻意练习，也是对自己注意力的一次盘点。',
    paragraphs: [
      '每年年初我都会做一次「数字断舍离」：把手机上的应用清到只剩下的确每天会用的那些。今年的数量是九个，比去年少了三个。',
      '留下来的标准只有两条：它是否解决了一个真实且高频的问题；它是否尊重我的时间。任何带信息流的应用都会被严格审查。',
      '阅读类只保留了一个 RSS 阅读器和一个稍后读工具，写作类保留一个纯文本编辑器，剩下的都是工具属性极强的应用。',
      '应用越少，启动手机的理由就越少。这大概是今年最划算的一次自我投资。',
    ],
  },
  {
    feedId: 'seed-sspai',
    hoursAgo: 26,
    title: '用纯前端把一款阅读器做到「可以日用」',
    author: '北鸮',
    summary: '不接后端、不做账号体系，一个本地优先的阅读器能走多远？',
    paragraphs: [
      '本地优先（local-first）的核心不是「离线可用」，而是「数据属于你」。所有订阅、已读状态、收藏都保存在设备上，换设备时用一份 JSON 就能迁移。',
      '这类应用的工程难点往往不在功能，而在状态管理：哪些数据需要持久化、哪些可以重新拉取、冲突时相信谁。把这三件事想清楚，代码量其实很小。',
      '另一个容易被忽略的是抓取失败的降级。网络抖动、源站限流、XML 格式不规范，任何一个都会让界面变空。稳妥的做法是保留上一次成功的内容，把错误挂在订阅源上，而不是清空列表。',
      '最后是节奏。阅读器不该制造焦虑，未读数字、红点、推送都应该默认关闭。',
    ],
  },
  {
    feedId: 'seed-ruanyf',
    hoursAgo: 3,
    title: '科技爱好者周刊（第 331 期）：AI 时代的个人工具',
    author: '阮一峰',
    summary: '本期话题：一个人如何用 AI 维护十几个小工具；以及为什么「够用」比「强大」更重要。',
    paragraphs: [
      '本周有个读者问我，AI 编程助手会不会让人变懒。我的看法是，它确实降低了动手的门槛，但也抬高了判断的门槛。',
      '以前写不出来的代码，现在是「写得出来但不确定对不对」。这意味着评审、测试和领域知识变得比语法更重要。',
      '周刊里推荐了一个很有意思的项目：把 RSS 阅读器和本地 AI 结合，用一次本地推理给每篇文章生成三行摘要，不上传任何数据。',
      '工具的价值不在于功能列表有多长，而在于它能不能稳定地解决你那一个具体问题。',
    ],
  },
  {
    feedId: 'seed-ruanyf',
    hoursAgo: 52,
    title: '为什么我更愿意写「小软件」',
    author: '阮一峰',
    summary: '大系统解决组织的问题，小软件解决个人的问题。后者的反馈循环更短，也更有乐趣。',
    paragraphs: [
      '小软件的定义很简单：一个人能在几周内写完，一个人能维护，解决一个具体场景的问题。',
      '它的好处是完整。你可以同时是产品、开发和用户，不用开会，不用对齐，不用等排期。做错了改一行就好。',
      '缺点也很明显：没有规模效应，商业上很难做大。但对个人来说，能覆盖自己的需求，本身就已经回本了。',
      '如果你一直想动手做点什么，从你每天都会用到的那个小痛点开始，别从「平台」开始。',
    ],
    starred: true,
  },
  {
    feedId: 'seed-hn',
    hoursAgo: 0.7,
    title: 'Show HN: A local-first RSS reader with no account and no tracking',
    author: 'hnuser',
    summary:
      'I built a small RSS reader that stores everything on device. No sync server, no analytics, no sign-up. Would love feedback on the reading experience.',
    paragraphs: [
      'The whole app is around 4k lines. Feeds are fetched directly from the client, parsed locally, and cached in a single file. The only network calls are the feed URLs you add.',
      'The hardest part was not the UI, it was making refresh failures invisible. If one feed times out, the rest of the timeline should still update.',
      'I deliberately left out unread counts and push notifications. Reading should be something you choose to do, not something that interrupts you.',
      'Next step is OPML import/export, then maybe a simple full-text search over the local cache.',
    ],
    starred: true,
  },
  {
    feedId: 'seed-hn',
    hoursAgo: 4,
    title: 'SQLite is all you need for local data',
    author: 'simonw',
    summary: 'A practical look at why SQLite keeps winning for desktop and mobile apps that need durable local storage.',
    paragraphs: [
      'Every few years someone announces that SQLite is obsolete, and every few years it quietly powers another generation of applications.',
      'For a local-first app, the requirements are boring: atomic writes, crash safety, a query language, and a file you can copy. SQLite gives you all four with zero operations.',
      'The interesting part is the boundary. Keep derived data in memory, keep source of truth on disk, and treat the database as a cache that happens to be durable.',
    ],
  },
  {
    feedId: 'seed-hn',
    hoursAgo: 14,
    title: 'The case against infinite scroll',
    author: 'jamesclear',
    summary: 'Infinite scroll optimizes for consumption, not completion. Finite interfaces give users a sense of progress and control.',
    paragraphs: [
      'A feed with no end is a feed you cannot finish. That sounds trivial until you notice how much of modern product design depends on the absence of an ending.',
      'Finite lists create natural stopping points. They let users build a mental model of how much is left, and they make returning to the app feel like a decision rather than a reflex.',
      'Pagination is unfashionable, but it is also honest. It says: here is a bounded amount of new information, and you are allowed to be done.',
    ],
  },
  {
    feedId: 'seed-verge',
    hoursAgo: 2.2,
    title: 'The next wave of AI gadgets is trying to disappear',
    author: 'David Pierce',
    summary: 'Ambient computing is back, this time with better models and smaller batteries. The question is whether anyone wants it.',
    paragraphs: [
      'The first generation of AI hardware tried to replace your phone. The second generation is trying to stop being hardware at all: a pendant, a clip, a pair of glasses that mostly stays out of the way.',
      'The technical story is straightforward. Models are smaller, latency is lower, and on-device speech recognition finally works well enough to be useful.',
      'The product story is harder. Ambient devices only work if they are reliable enough to forget about, and expensive enough to justify, which is an awkward combination.',
      'For now, the most successful AI gadget may be the one you already own.',
    ],
  },
  {
    feedId: 'seed-verge',
    hoursAgo: 30,
    title: 'E-ink readers are having a quiet renaissance',
    author: 'Victoria Song',
    summary: 'Color e-ink, faster refresh rates, and a backlash against glowing rectangles are pushing a niche category back into the spotlight.',
    paragraphs: [
      'E-ink displays have always been excellent at one thing: showing text without asking for your attention. For a decade, that was enough for a small, loyal audience.',
      'New color panels and faster controllers are expanding what the category can do, from note-taking to comics, without changing the fundamental promise: low power, low glare, low distraction.',
      'The appeal is not nostalgia. It is the rare feeling of using a screen that has no other purpose than the one in front of you.',
    ],
  },
];

export const seedArticles: Article[] = inputs.map((item, index) => {
  const publishedAt = now - item.hoursAgo * HOUR;
  const read = item.read ?? index > 5;
  return {
    id: `seed-article-${index + 1}`,
    feedId: item.feedId,
    title: item.title,
    link: `https://example.com/seed/${index + 1}`,
    summary: item.summary,
    content: item.paragraphs.join('\n\n'),
    author: item.author,
    publishedAt,
    cover: null,
    // 已读的种子文章带 readAt（发布后 2~5 小时读掉），让统计/画像开箱就有真实分布
    read,
    readAt: read ? Math.min(now - HOUR, publishedAt + (2 + ((index * 7) % 4)) * HOUR) : undefined,
    starred: item.starred ?? false,
  };
});