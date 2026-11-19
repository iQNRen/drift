import { t } from './i18n';

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return t('format.justNow');
  if (min < 60) return t('format.minutesAgo', { n: min });
  const hour = Math.floor(min / 60);
  if (hour < 24) return t('format.hoursAgo', { n: hour });
  const day = Math.floor(hour / 24);
  if (day === 1) return t('format.yesterday');
  if (day < 7) return t('format.daysAgo', { n: day });
  const d = new Date(ts);
  return t('format.monthDay', { month: d.getMonth() + 1, day: d.getDate() });
}

export function clockTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fullDate(ts: number): string {
  const d = new Date(ts);
  return t('format.fullDate', { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() });
}

export function dayLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDay) / 86400000);
  if (diffDays === 0) return t('format.today');
  if (diffDays === 1) return t('format.yesterday');
  if (diffDays < 7) return t('format.daysAgo', { n: diffDays });
  return t('format.monthDay', { month: d.getMonth() + 1, day: d.getDate() });
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return t('format.night');
  if (h < 11) return t('format.morning');
  if (h < 14) return t('format.noon');
  if (h < 19) return t('format.afternoon');
  return t('format.evening');
}

export function readingMinutes(text: string): number {
  const chars = text.replace(/\s/g, '').length;
  const zh = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const words = chars - zh + zh / 2;
  return Math.max(1, Math.round(words / 400));
}
