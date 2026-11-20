/**
 * 第三方通知渠道推送：用户自配渠道凭证，纯本地 HTTPS 发送。
 *  - Telegram：Bot API sendMessage（需 bot token + chat_id）
 *  - 飞书：自定义机器人 Webhook
 *  - 微信：个人微信无公开 API，走 Server酱 / PushPlus 服务号中转
 * 说明：纯本地发送要求 app 进程存活（打开/刷新/生成日报时触发）；
 *  app 被杀后要真正后台推送需云端轮询后端（后置）。
 */

import type { NotifyChannelConfig } from '../types';

const TIMEOUT_MS = 12000;

async function postJson(url: string, body: unknown, headers?: Record<string, string>): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`渠道返回 ${response.status}`);
  } finally {
    clearTimeout(timer);
  }
}

export function channelReady(cfg: NotifyChannelConfig): boolean {
  if (!cfg.enabled) return false;
  if (cfg.channel === 'telegram') return Boolean(cfg.botToken && cfg.chatId);
  if (cfg.channel === 'feishu') return Boolean(cfg.webhook);
  if (cfg.channel === 'wechat') return Boolean(cfg.sendKey);
  return false;
}

/** 发送一条通知到指定渠道（未配置完整则抛错） */
export async function sendChannel(cfg: NotifyChannelConfig, title: string, body: string): Promise<void> {
  if (!channelReady(cfg)) throw new Error('渠道未配置完整');
  const text = `${title}\n${body}`;
  if (cfg.channel === 'telegram') {
    await postJson(`https://api.telegram.org/bot${cfg.botToken}/sendMessage`, {
      chat_id: cfg.chatId,
      text,
      disable_web_page_preview: true,
    });
    return;
  }
  if (cfg.channel === 'feishu') {
    await postJson(cfg.webhook as string, {
      msg_type: 'text',
      content: { text },
    });
    return;
  }
  // wechat
  if (cfg.provider === 'pushplus') {
    await postJson('https://www.pushplus.plus/send', {
      token: cfg.sendKey,
      title,
      content: body,
    });
    return;
  }
  // serverchan
  await postJson(`https://sctapi.ftqq.com/${cfg.sendKey}.send`, {
    title,
    desp: body,
  });
}

/** 发送测试消息，验证渠道配置 */
export async function testChannel(cfg: NotifyChannelConfig): Promise<void> {
  await sendChannel(cfg, 'Drift 测试', '这是一条来自 Drift 的测试通知 ✅');
}

/** 汇总：把一条通知推送到所有已启用且配置完整的渠道，返回成功数 */
export async function sendToAll(
  channels: NotifyChannelConfig[],
  title: string,
  body: string
): Promise<number> {
  const ready = channels.filter(channelReady);
  if (ready.length === 0) return 0;
  const results = await Promise.allSettled(
    ready.map((cfg) => sendChannel(cfg, title, body))
  );
  return results.filter((r) => r.status === 'fulfilled').length;
}
