import { decodeEntities } from './rss';

export type OpmlFeed = {
  title: string;
  xmlUrl: string;
  htmlUrl: string;
};

function attr(source: string, name: string): string {
  const re = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i');
  const hit = re.exec(source);
  return hit ? hit[2] ?? hit[3] ?? '' : '';
}

export function parseOpml(xml: string): OpmlFeed[] {
  if (!/<opml[\s>]/i.test(xml) && !/<outline[\s>]/i.test(xml)) return [];
  const feeds: OpmlFeed[] = [];
  const seen = new Set<string>();
  const re = /<outline\b([^>]*?)\/?>/gi;
  let match = re.exec(xml);
  while (match) {
    const attrs = match[1] ?? '';
    const rawUrl = attr(attrs, 'xmlUrl') || attr(attrs, 'xmlurl') || attr(attrs, 'url');
    const xmlUrl = decodeEntities(rawUrl).trim();
    if (xmlUrl && /^https?:\/\//i.test(xmlUrl) && !seen.has(xmlUrl.toLowerCase())) {
      seen.add(xmlUrl.toLowerCase());
      const label = decodeEntities(attr(attrs, 'title') || attr(attrs, 'text')).trim();
      feeds.push({
        title: label || xmlUrl,
        xmlUrl,
        htmlUrl: decodeEntities(attr(attrs, 'htmlUrl') || attr(attrs, 'htmlurl')).trim(),
      });
    }
    match = re.exec(xml);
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