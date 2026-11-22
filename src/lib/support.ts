/**
 * 赞助/支持入口配置。
 * - githubSponsors：GitHub Sponsors 主页（需在 GitHub 上开通）
 * - afdian：爱发电主页链接，留空则隐藏对应按钮
 * 想换成自己的收款码：把二维码图片放到 assets/ 并在 AboutScreen 的
 * QR 槽位里替换为 Image 组件即可。
 */

export const REPO_URL = 'https://github.com/iQNRen/drift';

export const SUPPORT_LINKS = {
  githubSponsors: 'https://github.com/sponsors/iQNRen',
  afdian: '',
} as const;

export function primarySupportUrl(): string {
  return SUPPORT_LINKS.afdian || SUPPORT_LINKS.githubSponsors;
}
