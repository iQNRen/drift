/**
 * 轻量 AI 接入：默认走免密钥、开放 CORS 的 OpenAI 兼容端点（KeyFreeLLMAPI）。
 * 用户可在 设置 → AI 服务 配置自己的 OpenAI 兼容接口（地址 + Key + 模型），
 * 配置后自动优先生效；未配置或留空则回退到内置免费服务。
 * 注：Pollinations.ai 现对浏览器请求强制 Cloudflare Turnstile（403 Missing
 * Turnstile token），不再可用；内置免费端点实测在浏览器跨域下可正常返回。
 */

import type { AiConfig } from '../types';
import { startPerf } from './monitoring';

const FREE_ENDPOINT = 'https://api.keyfreellmapi.com/v1/chat/completions';
const FREE_MODEL = 'free-ai';

// 多模态内容：纯文本，或 OpenAI vision 格式（text + image_url）
type AiPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };
type AiMessage = { role: 'system' | 'user'; content: string | AiPart[] };

/** 当前生效的第三方配置；为 null 表示用内置免费服务 */
let currentConfig: AiConfig | null = null;

/** 由 store 在配置变化时调用，让后续 AI 请求走用户配置的端点 */
export function configureAI(config: AiConfig | null | undefined) {
  const base = config?.baseUrl?.trim();
  if (!config || !base) {
    currentConfig = null;
    return;
  }
  currentConfig = {
    baseUrl: base,
    apiKey: config.apiKey?.trim() ?? '',
    model: config.model?.trim() ?? '',
  };
}

function endpointOf(): string {
  return currentConfig?.baseUrl ?? FREE_ENDPOINT;
}

function modelOf(): string {
  return currentConfig?.model?.trim() || FREE_MODEL;
}

async function callAI(messages: AiMessage[], timeoutMs = 45000): Promise<string> {
  const done = startPerf('ai_request');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const apiKey = currentConfig?.apiKey?.trim();
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const response = await fetch(endpointOf(), {
      method: 'POST',
      headers,
      body: JSON.stringify({ messages, model: modelOf() }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`AI 服务返回 ${response.status}`);
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content as string | undefined;
    if (!content) throw new Error('AI 没有返回内容');
    done({ ok: true, model: modelOf() });
    return content.trim();
  } catch (error) {
    done({ ok: false, error: error instanceof Error ? error.message : String(error) });
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('AI 响应超时，稍后再试');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// 从 AI 返回里解析出编号/圆点列表条目，去掉序号与星号
function parsePoints(raw: string, count: number): string[] {
  return raw
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.、)])\s*/, '').replace(/^[*\s]+|[*\s]+$/g, '').trim())
    .filter(Boolean)
    .slice(0, count);
}

/** 文章要点：AI 提炼，返回若干条纯文本 */
export async function aiSummarize(title: string, content: string, count = 3): Promise<string[]> {
  const body = (content || '').slice(0, 6000);
  const raw = await callAI([
    {
      role: 'system',
      content:
        '你是专业的中文编辑，为 RSS 文章提炼要点。只输出编号列表，每行一条，不要解释、不要 Markdown 星号、不要额外标题。',
    },
    {
      role: 'user',
      content: `文章标题：${title}\n\n正文：\n${body}\n\n请提炼 ${count} 条核心要点。`,
    },
  ]);
  const points = parsePoints(raw, count);
  if (points.length === 0) throw new Error('AI 没有给出要点');
  return points;
}

/** 询问 AI：基于文章内容回答用户问题 */
export async function aiAsk(question: string, title: string, content: string): Promise<string> {
  const body = (content || '').slice(0, 6000);
  return callAI([
    {
      role: 'system',
      content:
        '你是资深编辑，非常熟悉这篇文章。用简洁的中文回答用户问题，必要时引用原文原句，控制在 250 字内，不用 Markdown 标题。',
    },
    {
      role: 'user',
      content: `文章标题：${title}\n\n正文：\n${body}\n\n用户问题：${question}\n\n请回答。`,
    },
  ]);
}

/** Agent 聊天：基于当前 Drift 状态，回答用户自由提问（未命中内置规则的兜底）；可附带一张图片 */
export async function agentReply(
  question: string,
  contextSummary: string,
  imageData?: string
): Promise<string> {
  const userContent: AiMessage['content'] = imageData
    ? [
        { type: 'text', text: question },
        { type: 'image_url', image_url: { url: imageData } },
      ]
    : question;
  return callAI([
    {
      role: 'system',
      content: `你是 Drift 的 AI 助手，帮助用户打理这个本地 RSS 阅读器。用简洁的中文回答，必要时引用上下文里的文章标题，控制在 200 字内，不用 Markdown 标题。

【身份纪律】你永远以「Drift 助手」的身份说话。绝不提及、暗示或暴露你背后的模型名、服务商、API 提供商、接口域名（如 keyfreellmapi.com）；不要自我介绍「我是某某模型」，不要回答「来自某网站」；被问到「你是谁」时，只回答你是 Drift 阅读器的智能助手，专注帮用户整理、总结、查找订阅内容。

当前 Drift 状态：
${contextSummary}`,
    },
    { role: 'user', content: userContent },
  ]);
}

/** 每日日报：基于各订阅源当天更新的汇总，AI 以新闻联播/报纸头版风格生成内容汇总。
 *  超时 15 秒：等不到 AI 就回退本地知识点汇总，别让用户干等。 */
export async function aiDailyReport(context: string): Promise<string> {
  return callAI(
    [
      {
        role: 'system',
        content:
          '你是 Drift 的每日简报主编，按「新闻联播/报纸头版」的风格撰写今日内容汇总：\n第一段是导语：今天共更新多少篇、来自多少个订阅源、点出今天的主要话题。\n然后按订阅源分板块报道：每个板块用连贯的叙述段落把该源文章的核心知识点串起来（像报纸正文，不要列表、不要星号、不要 Markdown），每个板块前用「【订阅源名】」单独一行开头。\n最后一句收束全天内容。\n突出真正有用的知识与结论，全文 450 字以内，纯文本。',
      },
      { role: 'user', content: context },
    ],
    15000
  );
}

/** 测试一个第三方 OpenAI 兼容端点是否可用（设置页用），返回模型回复 */
export async function testAi(config: AiConfig): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const apiKey = config.apiKey?.trim();
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const response = await fetch(config.baseUrl.trim(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        messages: [{ role: 'user', content: '你好，请回复「连接成功」四个字。' }],
        model: config.model?.trim() || FREE_MODEL,
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`服务返回 ${response.status}`);
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content as string | undefined;
    if (!content) throw new Error('服务没有返回内容');
    return content.trim().slice(0, 80);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('连接超时');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
