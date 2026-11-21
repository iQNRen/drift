const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  copy: '©',
  middot: '·',
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => safeCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => safeCharCode(parseInt(dec, 10)))
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);
}

function safeCharCode(code: number): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

export function toParagraphs(html: string, baseUrl?: string): string {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote)>/gi, '\n\n')
    // 引用块：整段前缀 ❝，阅读页渲染为引用样式
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner: string) => {
      const text = decodeEntities(inner.replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
      return text ? `\n\n❝ ${text}\n\n` : '\n\n';
    })
    // 列表项：加圆点前缀
    .replace(/<li[^>]*>/gi, '\n• ')
    // 保留正文图片：转成段落级标记，阅读页按标记渲染成图片块
    .replace(/<img[^>]*>/gi, (tag) => {
      const src = /src=["']([^"']+)["']/i.exec(tag)?.[1];
      if (!src) return ' ';
      const url = baseUrl ? absoluteUrl(decodeEntities(src), baseUrl) : decodeEntities(src);
      return `\n\n[img:${url}]\n\n`;
    })
    // 保留正文视频（<video><source> 或 video src）：转成标记，阅读页用 HTML5 video 播放
    .replace(/<video[\s\S]*?<\/video>/gi, (tag) => {
      const src =
        /<source[^>]+src=["']([^"']+)["']/i.exec(tag)?.[1] ??
        /src=["']([^"']+)["']/i.exec(tag)?.[1];
      if (!src) return ' ';
      const url = baseUrl ? absoluteUrl(decodeEntities(src), baseUrl) : decodeEntities(src);
      return `\n\n[video:${url}]\n\n`;
    })
    // 保留正文 iframe（YouTube / B站 / 微博视频等内嵌播放器）：转成标记，阅读页 iframe 播放
    .replace(/<iframe[^>]*>/gi, (tag) => {
      const src = /src=["']([^"']+)["']/i.exec(tag)?.[1];
      if (!src) return ' ';
      const url = baseUrl ? absoluteUrl(decodeEntities(src), baseUrl) : decodeEntities(src);
      return `\n\n[iframe:${url}]\n\n`;
    })
    // 保留正文链接：转成行内标记 [link:url|文字]，阅读页渲染为可点击链接
    .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, inner: string) => {
      const text = decodeEntities(inner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (!text) return ' ';
      const url = baseUrl ? absoluteUrl(decodeEntities(href), baseUrl) : decodeEntities(href);
      return `[link:${url}|${text}]`;
    })
    .replace(/<[^>]+>/g, '');
  const text = decodeEntities(cleaned).replace(/\r/g, '');
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter((p) => p.length > 0)
    .join('\n\n')
    .trim();
}

function firstTag(block: string, names: string[]): string {
  for (const name of names) {
    const re = new RegExp(
      `<${name}\\b[^>]*>(?:\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*|([\\s\\S]*?))</${name}>`,
      'i'
    );
    const hit = re.exec(block);
    if (hit) {
      const value = hit[1] ?? hit[2] ?? '';
      return decodeEntities(value).trim();
    }
  }
  return '';
}

function firstAttr(block: string, names: string[], attr: string): string {
  for (const name of names) {
    const re = new RegExp(`<${name}[^>]*\\b${attr}=["']([^"']+)["'][^>]*>`, 'i');
    const hit = re.exec(block);
    if (hit) return decodeEntities(hit[1]).trim();
  }
  return '';
}

function absoluteUrl(url: string, base: string): string {
  if (!url) return '';
  if (/^(https?:)?\/\//i.test(url)) return url.startsWith('//') ? `https:${url}` : url;
  if (/^(data|mailto):/i.test(url)) return url;
  if (url.startsWith('/')) {
    const host = /^(https?:\/\/[^/]+)/i.exec(base)?.[1] ?? '';
    return host ? host + url : url;
  }
  return base.replace(/\/+$/, '') + '/' + url.replace(/^\.?\//, '');
}

function pickCover(html: string, block: string, base: string): string | null {
  const fromBlock = firstAttr(block, ['media:content', 'media:thumbnail', 'enclosure'], 'url');
  if (fromBlock && (/\.(jpe?g|png|webp|gif|avif)/i.test(fromBlock) || /image/i.test(firstAttr(block, ['media:content', 'enclosure'], 'type')))) {
    return absoluteUrl(fromBlock, base);
  }
  const img = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  if (img) return absoluteUrl(decodeEntities(img[1]), base);
  return null;
}

function findAlternateLink(xml: string): string {
  const re = /<link\b[^>]*>/gi;
  let match = re.exec(xml);
  while (match) {
    const tag = match[0];
    if (/rel=["']alternate["']/i.test(tag)) {
      const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
      if (href) return href;
    }
    match = re.exec(xml);
  }
  return '';
}

function hash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 + c, 2246822519);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

export type ParsedArticle = {
  id: string;
  title: string;
  link: string;
  summary: string;
  content: string;
  author: string;
  publishedAt: number;
  cover: string | null;
};

export type ParsedFeed = {
  title: string;
  siteUrl: string;
  description: string;
  items: ParsedArticle[];
};

const MAX_ITEMS = 40;

export function parseFeed(xml: string, feedUrl: string): ParsedFeed {
  const channel = /<channel[\s\S]*?<\/channel>/i.exec(xml)?.[0];
  const container = channel ?? xml;

  const rawTitle = firstTag(container, ['title']) || firstTag(xml, ['title']);
  const feedTitle = stripTags(rawTitle);
  const siteUrlRaw =
    firstTag(channel ?? '', ['link']) ||
    (firstAttr(xml, ['feed'], 'xml:base') || '') ||
    '';
  const atomLink = findAlternateLink(xml);
  const siteUrl = absoluteUrl(atomLink || siteUrlRaw, feedUrl);
  const description = stripTags(firstTag(container, ['description', 'subtitle'])).slice(0, 160);

  const itemBlocks = /<item[\s>][\s\S]*?<\/item>/gi;
  const entryBlocks = /<entry[\s>][\s\S]*?<\/entry>/gi;
  const items = xml.match(itemBlocks)?.map((b) => parseItem(b, feedUrl, siteUrl)) ?? [];
  if (items.length === 0) {
    const entries = xml.match(entryBlocks) ?? [];
    entries.forEach((b) => {
      const parsed = parseItem(b, feedUrl, siteUrl, true);
      items.push(parsed);
    });
  }

  return {
    title: feedTitle || hostOf(feedUrl) || '未命名订阅源',
    siteUrl: siteUrl || feedUrl,
    description,
    items: dedupeById(items).slice(0, MAX_ITEMS),
  };
}

function parseItem(block: string, feedUrl: string, siteUrl: string, atom = false): ParsedArticle {
  const title = stripTags(firstTag(block, ['title'])) || '无标题';
  let link = atom
    ? findAlternateLink(block) || firstAttr(block, ['link'], 'href') || ''
    : firstTag(block, ['link']);
  if (!link) link = firstTag(block, ['guid', 'id']);
  link = absoluteUrl(link.trim(), siteUrl || feedUrl);

  const contentHtml =
    firstTag(block, ['content:encoded']) ||
    firstTag(block, ['content']) ||
    firstTag(block, ['description', 'summary']);
  const summaryHtml = firstTag(block, ['description', 'summary', 'content']) || contentHtml;
  const summary = stripTags(summaryHtml).replace(/\s+/g, ' ').slice(0, 220);
  const content = toParagraphs(contentHtml, siteUrl || feedUrl);

  const author =
    stripTags(firstTag(block, ['dc:creator', 'author', 'name'])) || '';
  const dateRaw =
    firstTag(block, ['pubDate', 'published', 'updated', 'dc:date']) || '';
  const parsedDate = dateRaw ? Date.parse(dateRaw) : NaN;
  const publishedAt = Number.isFinite(parsedDate) ? parsedDate : Date.now();

  const cover = pickCover(contentHtml, block, siteUrl || feedUrl);

  return {
    id: hash(`${feedUrl}::${link || title}`),
    title,
    link,
    summary,
    content,
    author: author.length > 60 ? author.slice(0, 60) : author,
    publishedAt,
    cover,
  };
}

function dedupeById(items: ParsedArticle[]): ParsedArticle[] {
  const seen = new Set<string>();
  const out: ParsedArticle[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out.sort((a, b) => b.publishedAt - a.publishedAt);
}

export function hostOf(url: string): string {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url);
  return m ? m[1].replace(/^www\./i, '') : '';
}

export function normalizeFeedUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

export async function fetchFeed(feedUrl: string): Promise<ParsedFeed> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(feedUrl, {
      headers: {
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    if (!/<(rss|feed|rdf:RDF)/i.test(xml)) throw new Error('不是有效的 RSS/Atom 源');
    const parsed = parseFeed(xml, feedUrl);
    if (parsed.items.length === 0) throw new Error('源里没有可读取的文章');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}