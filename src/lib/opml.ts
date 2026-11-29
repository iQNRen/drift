import { decodeEntities } from './rss';

export type OpmlFeed = {
  title: string;
  xmlUrl: string;
  htmlUrl: string;
  /** 所属文件夹名（Folo/Reeder 等导出的嵌套 outline），导入时映射为分类 */
  category?: string;
};

function attr(source: string, name: string): string {
  const re = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i');
  const hit = re.exec(source);
  return hit ? hit[2] ?? hit[3] ?? '' : '';
}

/**
 * 解析 OPML：支持嵌套 <outline> 文件夹（Folo/Reeder 导出结构）。
 * 文件夹用 text/title 作为分类名，递归用栈跟踪，叶子（有 xmlUrl）收集为 feed。
 */
export function parseOpml(xml: string): OpmlFeed[] {
  if (!/<opml[\s>]/i.test(xml) && !/<outline[\s>]/i.test(xml)) return [];
  const feeds: OpmlFeed[] = [];
  const seen = new Set<string>();
  const folderStack: string[] = [];
  const tagRe = /<outline\b([^>]*?)(\/?)>|<\/outline>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(xml))) {
    const raw = match[0];
    if (raw.startsWith('</')) {
      folderStack.pop();
      continue;
    }
    const attrs = match[1] ?? '';
    const selfClosed = match[2] === '/';
    const rawUrl = attr(attrs, 'xmlUrl') || attr(attrs, 'xmlurl') || attr(attrs, 'url');
    const xmlUrl = decodeEntities(rawUrl).trim();
    if (xmlUrl && /^https?:\/\//i.test(xmlUrl)) {
      const key = xmlUrl.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        const label = decodeEntities(attr(attrs, 'title') || attr(attrs, 'text')).trim();
        const category = [...folderStack].reverse().find(Boolean);
        feeds.push({
          title: label || xmlUrl,
          xmlUrl,
          htmlUrl: decodeEntities(attr(attrs, 'htmlUrl') || attr(attrs, 'htmlurl')).trim(),
          category,
        });
      }
    } else {
      // 文件夹：text/title 入栈（可能为空字符串，取 category 时反向找非空）
      folderStack.push(decodeEntities(attr(attrs, 'text') || attr(attrs, 'title')).trim());
    }
    if (selfClosed && !xmlUrl) folderStack.pop();
  }
  return feeds;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildOpml(feeds: { title: string; url: string; siteUrl?: string }[]): string {
  const outlines = feeds
    .map(
      (feed) =>
        `    <outline type="rss" text="${escapeXml(feed.title)}" title="${escapeXml(
          feed.title
        )}" xmlUrl="${escapeXml(feed.url)}"${
          feed.siteUrl ? ` htmlUrl="${escapeXml(feed.siteUrl)}"` : ''
        } />`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>Drift 订阅源</title>
    <dateCreated>${new Date().toUTCString()}</dateCreated>
  </head>
  <body>
${outlines}
  </body>
</opml>`;
}