import type { Article, Category, Feed, Note, UsageStat } from '../types';

/**
 * 阅读画像引擎：全部指标跟随所选时间范围计算，用真实行为数据
 * （readAt 阅读时间戳、笔记、收藏、每日使用时长）推导，不拍脑袋。
 * 这里只算事实，不拼文案——展示文案在 StatsScreen 里用 i18n 组合。
 */

export type PersonaInput = {
  articles: Article[];
  feeds: Feed[];
  categories: Category[];
  notes: Note[];
  usageStats: UsageStat[];
  startMs: number;
  endMs: number;
  todayKey: string;
};

export type PersonaBucket = { key: PersonaTimeKey; label: string; count: number };

export type PersonaTimeKey = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

export type PersonaFeed = {
  id: string;
  title: string;
  color?: string;
  count: number;
  pct: number;
};

export type PersonaCat = { name: string; count: number; pct: number };

export type Persona = {
  enough: boolean;
  readCount: number;
  minutes: number;
  topFeeds: PersonaFeed[];
  catPref: PersonaCat[];
  buckets: PersonaBucket[];
  peak: { key: PersonaTimeKey; share: number } | null;
  notesInRange: number;
  starredTotal: number;
  interactionPct: number;
  diversityPct: number;
  streak: number;
  dailyAvg: number;
  timeKey: PersonaTimeKey;
  topic: string | null;
  depthKey: 'deep' | 'casual';
  breadthKey: 'broad' | 'focused';
};

const HOUR_BUCKETS: { key: PersonaTimeKey; from: number; to: number }[] = [
  { key: 'dawn', from: 5, to: 9 },
  { key: 'morning', from: 9, to: 13 },
  { key: 'afternoon', from: 13, to: 18 },
  { key: 'evening', from: 18, to: 23 },
  { key: 'night', from: 23, to: 24 },
  { key: 'night', from: 0, to: 5 },
];

function bucketOf(hour: number): PersonaTimeKey {
  const hit = HOUR_BUCKETS.find((b) => hour >= b.from && hour < b.to);
  return hit?.key ?? 'evening';
}

export function computePersona(input: PersonaInput): Persona {
  const { articles, feeds, categories, notes, usageStats, startMs, endMs, todayKey } = input;

  // 范围内已读（依据 readAt 阅读时间戳；旧数据已在加载时迁移兜底）
  const readInRange = articles.filter(
    (a) => a.read && typeof a.readAt === 'number' && a.readAt >= startMs && a.readAt <= endMs
  );
  const readCount = readInRange.length;

  const feedById = new Map(feeds.map((f) => [f.id, f]));
  const catNameById = new Map(categories.map((c) => [c.id, c.name]));

  // 最爱来源（范围内）
  const byFeed = new Map<string, number>();
  readInRange.forEach((a) => byFeed.set(a.feedId, (byFeed.get(a.feedId) ?? 0) + 1));
  const topFeeds: PersonaFeed[] = [...byFeed.entries()]
    .map(([id, count]) => ({
      id,
      title: feedById.get(id)?.title ?? '?',
      color: feedById.get(id)?.color,
      count,
      pct: readCount ? count / readCount : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // 分类偏好（范围内）
  const byCat = new Map<string, number>();
  readInRange.forEach((a) => {
    const cid = feedById.get(a.feedId)?.categoryId ?? '__none__';
    byCat.set(cid, (byCat.get(cid) ?? 0) + 1);
  });
  const catPref: PersonaCat[] = [...byCat.entries()]
    .map(([cid, count]) => ({
      name: cid === '__none__' ? '__uncat__' : (catNameById.get(cid) ?? '__uncat__'),
      count,
      pct: readCount ? count / readCount : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // 时段分布（按阅读发生的小时）
  const counts = new Map<PersonaTimeKey, number>();
  readInRange.forEach((a) => {
    const hour = new Date(a.readAt as number).getHours();
    const key = bucketOf(hour);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const buckets: PersonaBucket[] = HOUR_BUCKETS.filter(
    (b, i, arr) => arr.findIndex((x) => x.key === b.key) === i
  ).map((b) => ({
    key: b.key,
    label: b.key,
    count: counts.get(b.key) ?? 0,
  }));
  const peakBucket = [...buckets].sort((a, b) => b.count - a.count)[0];
  const peak =
    peakBucket && peakBucket.count > 0
      ? { key: peakBucket.key, share: readCount ? peakBucket.count / readCount : 0 }
      : null;
  const timeKey: PersonaTimeKey = peak?.key ?? 'evening';

  // 互动：范围内笔记 + 累计收藏（收藏无时间戳，作为近似信号）
  const notesInRange = notes.filter(
    (n) => n.createdAt >= startMs && n.createdAt <= endMs
  ).length;
  const starredTotal = articles.filter((a) => a.starred).length;
  const interactionPct = readCount ? (notesInRange + starredTotal) / readCount : 0;

  // 广度：范围内读过的源数占订阅源数
  const diversityPct = feeds.length
    ? byFeed.size / Math.min(feeds.length, 10)
    : 0;

  // 连续活跃天数：从今天（或昨天）往前数，每天都活跃
  const streak = computeStreak(usageStats, todayKey);

  // 范围内活跃日与日均
  const rangeDays = usageStats.filter(
    (s) => s.date >= dateKeyOf(startMs) && s.date <= dateKeyOf(endMs)
  );
  const activeInRange = rangeDays.filter(
    (s) => s.openMs > 0 || s.readCount > 0 || s.refreshCount > 0
  ).length;
  const totalMs = rangeDays.reduce((acc, s) => acc + s.openMs, 0);
  const minutes = Math.round(totalMs / 60_000);
  const dailyAvg = activeInRange ? readCount / activeInRange : 0;

  // 主分类：占比 ≥ 40% 才算有明确主题，否则视为杂食
  const topCat = catPref[0];
  const topic = topCat && topCat.pct >= 0.4 && topCat.name !== '__uncat__' ? topCat.name : null;

  const depthKey: 'deep' | 'casual' = interactionPct >= 0.35 || notesInRange >= 2 ? 'deep' : 'casual';
  const breadthKey: 'broad' | 'focused' = diversityPct >= 0.6 ? 'broad' : 'focused';

  return {
    enough: readCount >= 3,
    readCount,
    minutes,
    topFeeds,
    catPref,
    buckets,
    peak,
    notesInRange,
    starredTotal,
    interactionPct,
    diversityPct,
    streak,
    dailyAvg,
    timeKey,
    topic,
    depthKey,
    breadthKey,
  };
}

function dateKeyOf(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 连续活跃天数：从今天（或昨天）往前数，每天都活跃；供画像与「我的」身份卡共用 */
export function computeStreak(usageStats: UsageStat[], todayKey: string): number {
  const activeDays = new Set(
    usageStats
      .filter((s) => s.openMs > 0 || s.readCount > 0 || s.refreshCount > 0)
      .map((s) => s.date)
  );
  let streak = 0;
  const cursor = new Date();
  // 今天还没活跃不算断签，从昨天开始数
  if (!activeDays.has(todayKey)) cursor.setDate(cursor.getDate() - 1);
  for (let i = 0; i < 365; i++) {
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    const key = `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())}`;
    if (!activeDays.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
