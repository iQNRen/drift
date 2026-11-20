/**
 * 应用内通知中心：纯本地汇总事件（新文章 / 日报），
 * 每条通知可生成文本，经系统分享面板发送到微信 / 飞书 / Telegram 等渠道。
 * 真正的后台推送需要云端后端，属后续扩展。
 */

import type { AppNotification, AppNotificationKind } from '../types';

export function makeNotification(
  kind: AppNotificationKind,
  title: string,
  body: string,
  link?: string
): AppNotification {
  return {
    id: `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    title,
    body,
    link,
    createdAt: Date.now(),
    read: false,
  };
}

/** 生成可分享到渠道的消息文本 */
export function toShareText(n: AppNotification): string {
  return `${n.title}\n${n.body}`;
}
