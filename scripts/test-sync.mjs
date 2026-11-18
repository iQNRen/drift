import { mergeBackup } from '../src/lib/webdav-core.ts';

function assert(cond, message) {
  if (!cond) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`ok - ${message}`);
  }
}

const feed = (id, url, title = id) => ({
  id,
  title,
  url,
  siteUrl: url,
  description: '',
  color: '#FF5A1F',
  addedAt: 1,
  lastFetchedAt: null,
  error: null,
});

const article = (id, feedId, over = {}) => ({
  id,
  feedId,
  title: `Article ${id}`,
  link: `https://example.com/${id}`,
  summary: '',
  content: '',
  author: '',
  publishedAt: 1000,
  cover: null,
  read: false,
  starred: false,
  ...over,
});

const backup = ({ feeds = [], articles = [], tombstones = [], theme = 'light', font = 'small' }) => ({
  version: 1,
  app: 'drift',
  exportedAt: 1,
  feeds,
  articles,
  themeMode: theme,
  readerFont: font,
  deletedFeedUrls: tombstones,
});

const local = backup({
  feeds: [feed('fa-local', 'https://a.com/feed'), feed('fc', 'https://c.com/feed')],
  articles: [
    article('a1', 'fa-local', { publishedAt: 1000, read: false, starred: false }),
    article('a3', 'fa-local', { publishedAt: 1500, starred: true }),
    article('orphan', 'deleted-feed', { publishedAt: 900 }),
  ],
  theme: 'dark',
  font: 'large',
});

const remote = backup({
  feeds: [
    feed('fa-remote', 'https://a.com/feed/'),
    feed('fb', 'https://b.com/feed'),
    feed('fb2', 'https://b2.com/feed'),
  ],
  articles: [
    article('a1', 'fa-remote', { publishedAt: 1000, read: true }),
    article('a2', 'fa-remote', { publishedAt: 2000 }),
    article('a3', 'fa-remote', { publishedAt: 1500, starred: false }),
    article('b1', 'fb', { publishedAt: 1800 }),
  ],
});

const merged = mergeBackup(local, remote);

assert(merged.feeds.length === 4, '源按 url 合并：本地 2 + 云端独有 2');
assert(merged.feeds.some((f) => f.id === 'fa-local'), '同 url 时保留本地源配置');
assert(!merged.feeds.some((f) => f.id === 'fa-remote'), '同 url 的云端源不重复加入');
assert(merged.feeds.some((f) => f.id === 'fb'), '云端独有源加入');
assert(merged.feeds.some((f) => f.id === 'fb2'), '云端其他源加入');

const a1 = merged.articles.find((a) => a.id === 'a1');
assert(a1 && a1.read === true, '同 id 文章已读状态取并集');
const a2 = merged.articles.find((a) => a.id === 'a2');
assert(Boolean(a2), '云端新文章合并进时间线');
const a3 = merged.articles.find((a) => a.id === 'a3');
assert(a3 && a3.starred === true, '收藏状态取并集');
assert(!merged.articles.some((a) => a.id === 'orphan'), '本地已删除源的文章被过滤');
assert(!merged.articles.some((a) => a.feedId === 'fa-remote'), '云端文章挂到本地源 id 下');
assert(merged.articles[0].publishedAt >= merged.articles[1].publishedAt, '合并后按时间倒序');
assert(merged.themeMode === 'dark' && merged.readerFont === 'large', '本机外观与字号优先');

const withTombstone = mergeBackup(
  backup({ feeds: [feed('fa', 'https://a.com/feed')], tombstones: ['https://b.com/feed/'] }),
  backup({ feeds: [feed('fb', 'https://b.com/feed')] })
);
assert(withTombstone.feeds.length === 1, '墓碑阻止云端已删除的源复活');
assert(withTombstone.deletedFeedUrls.length >= 1, '墓碑会继续传播到云端');

const newer = mergeBackup(
  backup({
    feeds: [feed('fa', 'https://a.com/feed')],
    articles: [article('a1', 'fa', { title: '旧标题', publishedAt: 1000 })],
  }),
  backup({
    feeds: [feed('fa', 'https://a.com/feed')],
    articles: [article('a1', 'fa', { title: '新标题', publishedAt: 3000 })],
  })
);
assert(newer.articles[0].title === '新标题', '较新的正文内容覆盖旧内容');

const empty = mergeBackup(backup({}), backup({}));
assert(empty.feeds.length === 0 && empty.articles.length === 0, '空备份合并不报错');

console.log(process.exitCode ? '合并逻辑测试未通过' : '合并逻辑测试全部通过');