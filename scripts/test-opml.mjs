import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drift-opml-'));
fs.copyFileSync('src/lib/rss.ts', path.join(tmpDir, 'rss.ts'));
const opmlSource = fs
  .readFileSync('src/lib/opml.ts', 'utf8')
  .replaceAll("from './rss'", "from './rss.ts'");
fs.writeFileSync(path.join(tmpDir, 'opml.ts'), opmlSource);

const { parseOpml, buildOpml } = await import(pathToFileURL(path.join(tmpDir, 'opml.ts')).href);

function assert(cond, message) {
  if (!cond) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`ok - ${message}`);
  }
}

const sample = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>My Subscriptions</title></head>
  <body>
    <outline text="Tech">
      <outline type="rss" text="少数派 &amp; 科技" xmlUrl="https://sspai.com/feed" htmlUrl="https://sspai.com" />
      <outline type="rss" title="Hacker News" xmlUrl="https://hnrss.org/frontpage" />
      <outline type="rss" text="Duplicated" xmlUrl="https://hnrss.org/frontpage" />
    </outline>
    <outline type="rss" text="阮一峰" xmlUrl="https://www.ruanyifeng.com/blog/atom.xml" />
    <outline type="rss" text="Bad" xmlUrl="ftp://example.com/feed" />
  </body>
</opml>`;

const feeds = parseOpml(sample);
assert(feeds.length === 3, '解析嵌套 outline 并去重、过滤非 http 源');
assert(feeds[0].title === '少数派 & 科技', '属性实体解码');
assert(feeds[1].title === 'Hacker News', 'title 属性优先');
assert(parseOpml('not opml at all').length === 0, '非 OPML 返回空数组');
assert(parseOpml('<opml><body></body></opml>').length === 0, '没有 outline 返回空数组');

const xml = buildOpml([
  { title: 'A & B <测试>', url: 'https://example.com/feed?a=1&b=2', siteUrl: 'https://example.com' },
  { title: 'Plain', url: 'https://plain.example.com/rss' },
]);
const roundTrip = parseOpml(xml);
assert(roundTrip.length === 2, '生成后可以重新解析');
assert(roundTrip[0].title === 'A & B <测试>', '生成时正确转义并还原标题');
assert(roundTrip[0].xmlUrl === 'https://example.com/feed?a=1&b=2', 'URL 中的 & 正确还原');
assert(roundTrip[1].htmlUrl === '', '缺少 htmlUrl 时留空');
assert(xml.includes('version="2.0"'), '生成合法 OPML 2.0');

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(process.exitCode ? 'OPML 测试未通过' : 'OPML 测试全部通过');