/**
 * 免费机器翻译：MyMemory API（无需密钥，国内可达，支持浏览器 CORS）。
 * Google 的免费端点在国内不可达，微软 edge 认证端点同样被墙，故选 MyMemory。
 * 长文按句子切块（单请求上限约 500 字节），结果按原文缓存。
 */

const API = 'https://api.mymemory.translated.net/get';
const CACHE_LIMIT = 300;
const cache = new Map<string, string>();

export function isMostlyChinese(text: string): boolean {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
  return cjk > 0 && cjk >= latin;
}

function sourceLangOf(text: string): string {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\uac00-\ud7af]/.test(text)) return 'ko';
  return 'en';
}

// 按句子边界切块，单块不超过 limit 字符
function chunkText(text: string, limit = 400): string[] {
  const sentences = text
    .replace(/\r/g, '')
    .split(/(?<=[。！？!?．.])|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (sentence.length > limit) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      for (let i = 0; i < sentence.length; i += limit) {
        chunks.push(sentence.slice(i, i + limit));
      }
      continue;
    }
    if ((current ? `${current} ${sentence}` : sentence).length > limit) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function translateChunk(text: string, from: string, to: string): Promise<string> {
  const key = `${from}|${to}:${text}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const response = await fetch(`${API}?q=${encodeURIComponent(text)}&langpair=${from}|${to}`);
  if (!response.ok) throw new Error(`翻译服务返回 ${response.status}`);
  const data = await response.json();
  const translated = data?.responseData?.translatedText as string | undefined;
  if (data?.responseStatus !== 200 || !translated) {
    throw new Error(data?.responseDetails || '翻译服务没有返回结果');
  }
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) {
    throw new Error('今日翻译配额已用尽，明天再试');
  }
  if (cache.size > CACHE_LIMIT) cache.clear();
  cache.set(key, translated);
  return translated;
}

export async function translateToChinese(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';
  // 图片标记原样保留，不送翻译
  if (/^\[img:[^\]]+\]$/.test(clean)) return clean;
  if (isMostlyChinese(clean)) return clean;
  const from = sourceLangOf(clean);
  const chunks = chunkText(clean);
  const parts: string[] = [];
  for (const chunk of chunks) {
    parts.push(await translateChunk(chunk, from, 'zh-CN'));
  }
  return parts.join('');
}

/** 并发翻译多个段落，保持原始顺序；任一段失败即抛错 */
export async function translateParagraphs(paragraphs: string[], concurrency = 3): Promise<string[]> {
  const results = new Array<string>(paragraphs.length).fill('');
  let index = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, paragraphs.length) },
    async () => {
      while (index < paragraphs.length) {
        const current = index;
        index += 1;
        results[current] = await translateToChinese(paragraphs[current]);
      }
    }
  );
  await Promise.all(workers);
  return results;
}
