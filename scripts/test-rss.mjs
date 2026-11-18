import { parseFeed, normalizeFeedUrl, hostOf, toParagraphs } from '../src/lib/rss.ts';

const rss = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <title>测试 &amp; 源</title>
  <link>https://example.com</link>
  <description>一个用于测试的 RSS 源</description>
  <item>
    <title><![CDATA[第一篇：Hello]]></title>
    <link>https://example.com/a/1</link>
    <description><![CDATA[<p>这是 <b>摘要</b> 内容。</p><img src="/cover.jpg">]]></description>
    <pubDate>Tue, 17 Nov 2026 10:00:00 GMT</pubDate>
    <dc:creator>张三</dc:creator>
  </item>
  <item>
    <title>第二篇</title>
    <link>/a/2</link>
    <description>纯文本摘要</description>
    <pubDate>Tue, 17 Nov 2026 08:00:00 GMT</pubDate>
  </item>
</channel></rss>`;

const atom = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom 源</title>
  <link href="https://atom.example.com/" rel="alternate"/>
  <entry>
    <title>Atom 条目</title>
    <link rel="alternate" href="/posts/1"/>
    <published>2026-11-17T09:00:00Z</published>
    <summary type="html">&lt;p&gt;Atom 摘要 &amp;amp; 更多&lt;/p&gt;</summary>
    <author><name>李四</name></author>
  </entry>
</feed>`;

function assert(cond, message) {
  if (!cond) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`ok - ${message}`);
  }
}

const parsedRss = parseFeed(rss, 'https://example.com/feed');
assert(parsedRss.title === '测试 & 源', 'RSS channel 标题');
assert(parsedRss.items.length === 2, 'RSS item 数量');
assert(parsedRss.items[0].title === '第一篇：Hello', 'CDATA 标题');
assert(parsedRss.items[0].link === 'https://example.com/a/1', '绝对链接');
assert(parsedRss.items[1].link === 'https://example.com/a/2', '相对链接补全');
assert(parsedRss.items[0].summary === '这是 摘要 内容。', 'HTML 摘要去标签');
assert(parsedRss.items[0].cover === 'https://example.com/cover.jpg', '封面图提取');
assert(parsedRss.items[0].author === '张三', '作者提取');

const parsedAtom = parseFeed(atom, 'https://atom.example.com/atom.xml');
assert(parsedAtom.title === 'Atom 源', 'Atom feed 标题');
assert(parsedAtom.items[0].title === 'Atom 条目', 'Atom entry 标题');
assert(parsedAtom.items[0].link === 'https://atom.example.com/posts/1', 'Atom rel=alternate 链接');
assert(parsedAtom.items[0].summary === 'Atom 摘要 & 更多', 'Atom 摘要实体解码');

assert(normalizeFeedUrl('sspai.com/feed') === 'https://sspai.com/feed', '裸域名补 https');
assert(hostOf('https://www.sspai.com/feed') === 'sspai.com', 'host 提取');
assert(
  toParagraphs('<p>第一段</p><p>第二段 &amp; 更多</p>') === '第一段\n\n第二段 & 更多',
  '正文切段'
);

console.log(process.exitCode ? 'RSS 解析测试未通过' : 'RSS 解析测试全部通过');