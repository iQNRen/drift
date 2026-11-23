import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { computePersona } from '../lib/persona';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { UsageStat } from '../types';

type StatsTab = 'today' | 'week' | 'month' | 'year' | 'custom';

function dateKey(d: Date): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatDuration(ms: number): string {
  if (ms <= 0) return '0 分钟';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} 小时 ${rest} 分` : `${hours} 小时`;
}

/** 柱顶紧凑数值：0 不显示，<1h 用分钟，>=1h 用小时（一位小数如有余） */
function formatShort(ms: number): string {
  if (ms <= 0) return '';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  return `${hours % 1 === 0 ? hours : hours.toFixed(1)}h`;
}

const BAR_TRACK_HEIGHT = 96;
const HEAT_CELL = 15;
const HEAT_GAP = 3;

export function StatsScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, usageStats, articles, feeds, categories, notes } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<StatsTab>('week');
  // 自定义时间范围（用户自选起始~结束）
  const [customStart, setCustomStart] = useState<Date | null>(null);
  const [customEnd, setCustomEnd] = useState<Date | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'start' | 'end'>('start');
  const [viewYm, setViewYm] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  // 页面入场动画：内容按卡片依次淡入上移
  const [intro] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return;
    intro.setValue(0);
    Animated.timing(intro, {
      toValue: 1,
      duration: 680,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [visible, tab, intro]);

  const today = useMemo(() => dateKey(new Date()), []);

  // 所选时间范围的毫秒区间：画像、来源、分类偏好全部跟随这个范围计算
  const rangeMs = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86_399_000;
    if (tab === 'today') return { startMs: startOfToday, endMs: endOfToday };
    if (tab === 'week') return { startMs: startOfToday - 6 * 86_400_000, endMs: endOfToday };
    if (tab === 'month') {
      return {
        startMs: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
        endMs: endOfToday,
      };
    }
    if (tab === 'year') {
      return { startMs: new Date(now.getFullYear(), 0, 1).getTime(), endMs: endOfToday };
    }
    return {
      startMs: customStart
        ? new Date(customStart.getFullYear(), customStart.getMonth(), customStart.getDate()).getTime()
        : 0,
      endMs: customEnd
        ? new Date(customEnd.getFullYear(), customEnd.getMonth(), customEnd.getDate()).getTime() +
          86_399_000
        : 0,
    };
  }, [tab, customStart, customEnd]);

  const persona = useMemo(
    () =>
      computePersona({
        articles,
        feeds,
        categories,
        notes,
        usageStats,
        startMs: rangeMs.startMs,
        endMs: rangeMs.endMs,
        todayKey: today,
      }),
    [articles, feeds, categories, notes, usageStats, rangeMs, today]
  );
  const range = useMemo<UsageStat[]>(() => {
    if (!usageStats.length) return [];
    if (tab === 'today') return usageStats.filter((s) => s.date === today);
    if (tab === 'week') {
      const days = new Set<string>();
      const now = new Date();
      for (let i = 0; i < 7; i++) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        days.add(dateKey(d));
      }
      return usageStats.filter((s) => days.has(s.date));
    }
    if (tab === 'month') return usageStats.filter((s) => s.date.startsWith(today.slice(0, 7)));
    if (tab === 'year') return usageStats.filter((s) => s.date.startsWith(today.slice(0, 4)));
    // 自定义范围：起始~结束（含两端，YYYY-MM-DD 字符串可直接比较）
    if (tab === 'custom') {
      if (!customStart || !customEnd) return [];
      const s = dateKey(customStart);
      const e = dateKey(customEnd);
      return usageStats.filter((st) => st.date >= s && st.date <= e);
    }
    return [];
  }, [tab, usageStats, today, customStart, customEnd]);

  const total = useMemo(
    () =>
      range.reduce(
        (acc, s) => ({
          openMs: acc.openMs + s.openMs,
          readCount: acc.readCount + s.readCount,
          refreshCount: acc.refreshCount + s.refreshCount,
        }),
        { openMs: 0, readCount: 0, refreshCount: 0 }
      ),
    [range]
  );

  const activeDays = useMemo(
    () =>
      range.filter((s) => s.openMs > 0 || s.readCount > 0 || s.refreshCount > 0).length,
    [range]
  );

  // 柱状数据：年度按 12 月；月度按周聚合（不每天显示，保留整月走势）；今日/周按天
  const bars = useMemo<{ label: string; value: number }[]>(() => {
    const now = new Date();
    if (tab === 'custom') {
      if (!customStart || !customEnd) return [];
      const spanDays = Math.round((customEnd.getTime() - customStart.getTime()) / 86400000) + 1;
      const byKey = new Map(range.map((s) => [s.date, s.openMs]));
      const out: { label: string; value: number }[] = [];
      if (spanDays <= 31) {
        for (let d = new Date(customStart); d <= customEnd; d.setDate(d.getDate() + 1)) {
          out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, value: byKey.get(dateKey(d)) ?? 0 });
        }
      } else if (spanDays <= 92) {
        for (let d = new Date(customStart); d <= customEnd; d.setDate(d.getDate() + 7)) {
          let v = 0;
          for (let i = 0; i < 7; i++) {
            const dd = new Date(d);
            dd.setDate(d.getDate() + i);
            if (dd > customEnd) break;
            v += byKey.get(dateKey(dd)) ?? 0;
          }
          out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, value: v });
        }
      } else {
        const months: { y: number; m: number }[] = [];
        const cur = new Date(customStart);
        while (cur <= customEnd) {
          months.push({ y: cur.getFullYear(), m: cur.getMonth() });
          cur.setMonth(cur.getMonth() + 1);
        }
        for (const { y, m } of months) {
          let v = 0;
          for (let d = 1; d <= 31; d++) {
            const dd = new Date(y, m, d);
            if (dd > customEnd) break;
            v += byKey.get(dateKey(dd)) ?? 0;
          }
          out.push({ label: `${m + 1}月`, value: v });
        }
      }
      return out;
    }
    if (tab === 'year') {
      const months = new Array(12).fill(0) as number[];
      for (const s of range) {
        const m = parseInt(s.date.slice(5, 7), 10) - 1;
        if (m >= 0 && m < 12) months[m] += s.openMs;
      }
      return months.map((v, i) => ({ label: `${i + 1}月`, value: v }));
    }
    if (tab === 'month') {
      const year = now.getFullYear();
      const month = now.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const byKey = new Map(range.map((s) => [s.date, s.openMs]));
      const buckets: { start: number; end: number }[] = [];
      for (let s = 1; s <= daysInMonth; s += 7) {
        buckets.push({ start: s, end: Math.min(s + 6, daysInMonth) });
      }
      return buckets.map((b) => {
        let value = 0;
        for (let d = b.start; d <= b.end; d++) {
          value += byKey.get(dateKey(new Date(year, month, d))) ?? 0;
        }
        return { label: `${b.start}-${b.end}日`, value };
      });
    }
    const days: { label: string; value: number }[] = [];
    const count = tab === 'today' ? 1 : 7;
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = dateKey(d);
      const stat = usageStats.find((s) => s.date === key);
      days.push({
        label: tab === 'today' ? t('stats.today') : `${d.getMonth() + 1}/${d.getDate()}`,
        value: stat?.openMs ?? 0,
      });
    }
    return days;
  }, [tab, range, usageStats, customStart, customEnd, t]);

  const maxBar = Math.max(...bars.map((b) => b.value), 1);

  // ===== 阅读篇数柱状数据（与时长图同一套分桶）=====
  const barsRead = useMemo<{ label: string; value: number }[]>(() => {
    const byKey = new Map(range.map((s) => [s.date, s.readCount]));
    const now = new Date();
    if (tab === 'today') {
      return [{ label: t('stats.today'), value: byKey.get(today) ?? 0 }];
    }
    if (tab === 'week') {
      const out: { label: string; value: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, value: byKey.get(dateKey(d)) ?? 0 });
      }
      return out;
    }
    if (tab === 'month') {
      const year = now.getFullYear();
      const month = now.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const out: { label: string; value: number }[] = [];
      for (let sB = 1; sB <= daysInMonth; sB += 7) {
        const e = Math.min(sB + 6, daysInMonth);
        let v = 0;
        for (let d = sB; d <= e; d++) v += byKey.get(dateKey(new Date(year, month, d))) ?? 0;
        out.push({ label: `${sB}-${e}日`, value: v });
      }
      return out;
    }
    if (tab === 'year') {
      const months = new Array(12).fill(0) as number[];
      for (const st of range) {
        const m = parseInt(st.date.slice(5, 7), 10) - 1;
        if (m >= 0 && m < 12) months[m] += st.readCount;
      }
      return months.map((v, i) => ({ label: `${i + 1}月`, value: v }));
    }
    if (!customStart || !customEnd) return [];
    const out: { label: string; value: number }[] = [];
    for (let d = new Date(customStart); d <= customEnd; d.setDate(d.getDate() + 1)) {
      out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, value: byKey.get(dateKey(d)) ?? 0 });
    }
    return out;
  }, [tab, range, usageStats, today, customStart, customEnd, t]);
  const maxBarRead = Math.max(...barsRead.map((b) => b.value), 1);

  // ===== 与上一等长周期对比 =====
  const compare = useMemo(() => {
    const span = rangeMs.endMs - rangeMs.startMs;
    const prevStart = rangeMs.startMs - span - 1;
    const prevEnd = rangeMs.startMs - 1;
    const inRange = (s: UsageStat) => {
      const t0 = new Date(`${s.date}T12:00:00`).getTime();
      return t0 >= prevStart && t0 <= prevEnd;
    };
    const prev = usageStats.filter(inRange);
    const prevRead = prev.reduce((acc, st) => acc + st.readCount, 0);
    const prevMs = prev.reduce((acc, st) => acc + st.openMs, 0);
    const deltaOf = (cur: number, before: number) =>
      before > 0 ? Math.round(((cur - before) / before) * 100) : null;
    return {
      readDelta: deltaOf(total.readCount, prevRead),
      durationDelta: deltaOf(total.openMs, prevMs),
      prevRead,
      prevDuration: formatDuration(prevMs),
    };
  }, [usageStats, rangeMs, total]);

  // ===== 活跃热力：最近 5 周（列=周，格=天，深浅=当天时长）=====
  // 活跃热力：最近一年（53 列 × 7 行），GitHub contributions 风格
  const heatmap = useMemo(() => {
    const byKey = new Map(usageStats.map((st) => [st.date, st.openMs]));
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 52 * 7 + 1);
    const cols: { key: string; ms: number; future: boolean }[][] = [];
    const monthLabels: { col: number; label: string }[] = [];
    let cursor = new Date(start);
    let lastMonth = -1;
    for (let c = 0; c < 53; c++) {
      const col: { key: string; ms: number; future: boolean }[] = [];
      for (let r = 0; r < 7; r++) {
        const key = dateKey(cursor);
        const future = cursor.getTime() > end.getTime();
        col.push({ key, ms: future ? 0 : (byKey.get(key) ?? 0), future });
        cursor.setDate(cursor.getDate() + 1);
      }
      const monthNow = new Date(cursor.getTime() - 86400000).getMonth() + 1;
      if (monthNow !== lastMonth) {
        monthLabels.push({ col: c, label: `${monthNow}月` });
        lastMonth = monthNow;
      }
      cols.push(col);
    }
    return { cols, monthLabels };
  }, [usageStats]);
  const avgMinutesPerArticle = total.readCount > 0 ? Math.round(total.openMs / 60_000 / total.readCount) : 0;

  // 柱体生长动画：切换维度或首次打开时从 0 长到目标高度
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [tab, progress]);

  if (!visible) return null;

  return (
    <View
      style={[
        styles.overlay,
        { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('stats.title')}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        {/* 时间维度切换 */}
        <View style={[styles.segRow, { backgroundColor: palette.surfaceAlt }]}>
          {(
            [
              ['today', t('stats.today')],
              ['week', t('stats.week')],
              ['month', t('stats.month')],
              ['year', t('stats.year')],
              ['custom', t('stats.custom')],
            ] as [StatsTab, string][]
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  if (key === 'custom') {
                    const ref = customEnd ?? customStart ?? new Date();
                    setViewYm({ y: ref.getFullYear(), m: ref.getMonth() });
                    setCustomOpen(true);
                  } else {
                    setCustomOpen(false);
                    setTab(key);
                  }
                }}
                style={[
                  styles.segItem,
                  active && {
                    backgroundColor: palette.surface,
                    shadowColor: '#000000',
                    shadowOpacity: 0.08,
                    shadowRadius: 5,
                    shadowOffset: { width: 0, height: 1 },
                    elevation: 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? palette.text : palette.textMuted,
                    fontSize: 12.5,
                    fontWeight: active ? '700' : '500',
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 自定义时间范围面板：用户自选起始~结束日期 */}
        {customOpen ? (
          <View
            style={[styles.customPanel, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {t('stats.customRange')}
            </Text>
            <View style={styles.customRow}>
              <Pressable
                style={[
                  styles.customField,
                  { backgroundColor: palette.surfaceAlt, borderColor: pickerTarget === 'start' ? palette.accent : palette.border },
                ]}
                onPress={() => setPickerTarget('start')}
              >
                <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
                  {t('stats.customStart')}
                </Text>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                  {customStart ? dateKey(customStart) : t('stats.pickDate')}
                </Text>
              </Pressable>
              <Text style={{ color: palette.textFaint, fontSize: 12 }}>—</Text>
              <Pressable
                style={[
                  styles.customField,
                  { backgroundColor: palette.surfaceAlt, borderColor: pickerTarget === 'end' ? palette.accent : palette.border },
                ]}
                onPress={() => setPickerTarget('end')}
              >
                <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
                  {t('stats.customEnd')}
                </Text>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                  {customEnd ? dateKey(customEnd) : t('stats.pickDate')}
                </Text>
              </Pressable>
            </View>

            <MonthGrid
              year={viewYm.y}
              month={viewYm.m}
              onPick={(d) => {
                if (pickerTarget === 'start') {
                  setCustomStart(d);
                  if (customEnd && d > customEnd) setCustomEnd(null);
                } else {
                  setCustomEnd(d);
                  if (customStart && d < customStart) setCustomStart(d);
                }
              }}
              onPrev={() =>
                setViewYm((v) => (v.m === 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m: v.m - 1 }))
              }
              onNext={() =>
                setViewYm((v) => (v.m === 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m: v.m + 1 }))
              }
              selected={pickerTarget === 'start' ? customStart : customEnd}
              start={customStart}
              end={customEnd}
            />

            <View style={styles.customActions}>
              <Pressable
                style={[styles.customBtn, { backgroundColor: palette.surfaceAlt }]}
                onPress={() => setCustomOpen(false)}
              >
                <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600' }}>
                  {t('stats.cancel')}
                </Text>
              </Pressable>
              <Pressable
                disabled={!customStart || !customEnd}
                style={[
                  styles.customBtn,
                  { backgroundColor: palette.accent, opacity: customStart && customEnd ? 1 : 0.5 },
                ]}
                onPress={() => {
                  setTab('custom');
                  setCustomOpen(false);
                }}
              >
                <Text style={{ color: palette.accentText, fontSize: 12.5, fontWeight: '700' }}>
                  {t('stats.apply')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* 汇总卡片 */}
        <StatReveal index={1} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.heroValue, { color: palette.text }]}>
            {formatDuration(total.openMs)}
          </Text>
          <Text style={[styles.heroLabel, { color: palette.textMuted }]}>
            {t('stats.duration')}
          </Text>
          <View style={[styles.heroRow, { borderTopColor: palette.border }]}>
            {[
              { value: `${total.readCount}`, label: t('stats.read') },
              { value: `${total.refreshCount}`, label: t('stats.refresh') },
              { value: `${activeDays}`, label: t('stats.activeDays') },
            ].map((cell, i) => (
              <React.Fragment key={cell.label}>
                {i > 0 ? (
                  <View style={[styles.heroDivider, { backgroundColor: palette.border }]} />
                ) : null}
                <View style={styles.heroCell}>
                  <Text style={{ color: palette.text, fontSize: 17, fontWeight: '800' }}>
                    {cell.value}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>{cell.label}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>
        </View>
        </StatReveal>

        {/* 时长柱状图 */}
        <StatReveal index={2} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('stats.chartTitle')}</Text>
          <View style={styles.chart}>
            {bars.map((b, i) => {
              const targetPx = Math.max(
                (b.value / maxBar) * BAR_TRACK_HEIGHT,
                b.value > 0 ? 6 : 2
              );
              const fillHeight = progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, targetPx],
              });
              const valueOpacity = progress.interpolate({
                inputRange: [0.5, 1],
                outputRange: [0, 1],
              });
              return (
                <View key={i} style={styles.barCol}>
                  <Animated.Text
                    numberOfLines={1}
                    style={[
                      styles.barValue,
                      { color: b.value > 0 ? palette.accent : palette.textFaint, opacity: valueOpacity },
                    ]}
                  >
                    {formatShort(b.value)}
                  </Animated.Text>
                  <View style={styles.barTrack}>
                    <Animated.View
                      style={[
                        styles.barFill,
                        {
                          height: fillHeight,
                          backgroundColor: b.value > 0 ? palette.accent : palette.border,
                        },
                      ]}
                    />
                  </View>
                  <Text numberOfLines={1} style={[styles.barLabel, { color: palette.textFaint }]}>
                    {b.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
        </StatReveal>

        {/* 阅读篇数柱状图 */}
        <StatReveal index={3} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('stats.readChartTitle')}</Text>
          <View style={styles.chart}>
            {barsRead.map((b, i) => {
              const targetPx = Math.max(
                (b.value / maxBarRead) * BAR_TRACK_HEIGHT,
                b.value > 0 ? 6 : 2
              );
              const fillHeight = progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, targetPx],
              });
              const valueOpacity = progress.interpolate({
                inputRange: [0.5, 1],
                outputRange: [0, 1],
              });
              return (
                <View key={i} style={styles.barCol}>
                  <Animated.Text
                    numberOfLines={1}
                    style={[
                      styles.barValue,
                      { color: b.value > 0 ? palette.accent : palette.textFaint, opacity: valueOpacity },
                    ]}
                  >
                    {b.value > 0 ? b.value : ''}
                  </Animated.Text>
                  <View style={styles.barTrack}>
                    <Animated.View
                      style={[
                        styles.barFill,
                        {
                          height: fillHeight,
                          backgroundColor: b.value > 0 ? palette.accent : palette.border,
                        },
                      ]}
                    />
                  </View>
                  <Text numberOfLines={1} style={[styles.barLabel, { color: palette.textFaint }]}>
                    {b.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
        </StatReveal>

        {/* 与上一周期对比 */}
        <StatReveal index={4} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('stats.compareTitle')}</Text>
          {[
            {
              label: t('stats.read'),
              cur: `${total.readCount} ${t('daily.unitArticle')}`,
              before: `${compare.prevRead} ${t('daily.unitArticle')}`,
              delta: compare.readDelta,
            },
            {
              label: t('stats.duration'),
              cur: formatDuration(total.openMs),
              before: compare.prevDuration,
              delta: compare.durationDelta,
            },
          ].map((row) => (
            <View key={row.label} style={styles.compareRow}>
              <Text style={{ color: palette.textMuted, fontSize: 12, width: 72 }}>{row.label}</Text>
              <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '700', flex: 1 }}>
                {row.cur}
              </Text>
              <Text style={{ color: palette.textFaint, fontSize: 12 }}>{row.before}</Text>
              {row.delta !== null ? (
                <View
                  style={[
                    styles.deltaChip,
                    {
                      backgroundColor:
                        row.delta >= 0 ? palette.accentSoft : palette.surfaceAlt,
                    },
                  ]}
                >
                  <Ionicons
                    name={row.delta >= 0 ? 'trending-up' : 'trending-down'}
                    size={12}
                    color={row.delta >= 0 ? palette.accent : palette.textMuted}
                  />
                  <Text
                    style={{
                      color: row.delta >= 0 ? palette.accent : palette.textMuted,
                      fontSize: 11,
                      fontWeight: '700',
                    }}
                  >
                    {row.delta >= 0 ? '+' : ''}
                    {row.delta}%
                  </Text>
                </View>
              ) : (
                <Text style={{ color: palette.textFaint, fontSize: 11 }}>—</Text>
              )}
            </View>
          ))}
        </View>
        </StatReveal>

        {/* 总结 */}
        <StatReveal index={5} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('stats.summary')}</Text>
          <Text style={{ color: palette.text, fontSize: 13, lineHeight: 21 }}>
            {t('stats.summaryText', {
              duration: formatDuration(total.openMs),
              read: total.readCount,
              refresh: total.refreshCount,
              days: activeDays,
            })}
          </Text>
        </View>
        </StatReveal>

        {/* 阅读画像：跟随所选范围的轻量行为分析，读得越多越准 */}
        <StatReveal index={6} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('stats.profile')}</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5, lineHeight: 17 }}>
            {t('stats.profileDesc')}
          </Text>

          {!persona.enough ? (
            <View style={styles.personaEmpty}>
              <Ionicons name="sparkles-outline" size={20} color={palette.textFaint} />
              <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 19, flex: 1 }}>
                {t('stats.personaEmpty')}
              </Text>
            </View>
          ) : (
            <>
              {/* 画像结论：时段 · 主题 · 深度 */}
              <View style={[styles.personaHero, { backgroundColor: palette.accentSoft }]}>
                <Text style={[styles.personaTitle, { color: palette.text }]}>
                  {[
                    t(`stats.personaTime.${persona.timeKey}`),
                    persona.topic ?? t('stats.personaTopicGeneral'),
                    t(`stats.personaDepth.${persona.depthKey}`),
                  ].join(' · ')}
                </Text>
                <Text style={[styles.personaInsight, { color: palette.textMuted }]}>
                  {t('stats.personaInsight', {
                    read: persona.readCount,
                    feed: persona.topFeeds[0]?.title ?? '',
                    pct: Math.round((persona.topFeeds[0]?.pct ?? 0) * 100),
                    time: t(`stats.hour.${persona.timeKey}`),
                    interaction: Math.round(persona.interactionPct * 100),
                  })}
                </Text>
                <View style={styles.personaTags}>
                  {[
                    `#${persona.topic ?? t('stats.personaTopicGeneral')}`,
                    t(`stats.personaBreadth.${persona.breadthKey}`),
                    t('stats.habitStreak', { n: persona.streak }),
                    t('stats.noteCount', { n: persona.notesInRange }),
                  ].map((tag) => (
                    <View
                      key={tag}
                      style={[styles.personaTag, { backgroundColor: palette.surface }]}
                    >
                      <Text style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '600' }}>
                        {tag}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* 来源构成：单条堆叠占比条 */}
              {persona.topFeeds.length > 0 ? (
                <>
                  <Text style={[styles.subTitle, { color: palette.text }]}>
                    {t('stats.sourceMix')}
                  </Text>
                  <View style={[styles.mixStrip, { backgroundColor: palette.surfaceAlt }]}>
                    {persona.topFeeds.map((f) => (
                      <View
                        key={f.id}
                        style={{
                          flex: Math.max(f.pct, 0.02),
                          backgroundColor: f.color ?? palette.accent,
                        }}
                      />
                    ))}
                  </View>
                  <View style={styles.mixLegend}>
                    {persona.topFeeds.slice(0, 3).map((f) => (
                      <View key={f.id} style={styles.mixLegendItem}>
                        <View
                          style={[
                            styles.mixLegendDot,
                            { backgroundColor: f.color ?? palette.accent },
                          ]}
                        />
                        <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 10.5, flex: 1 }}>
                          {f.title} {Math.round(f.pct * 100)}%
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}

              {/* 阅读时段分布 */}
              <Text style={[styles.subTitle, { color: palette.text }]}>{t('stats.hourDist')}</Text>
              <View style={styles.hourRow}>
                {persona.buckets.map((b) => {
                  const max = Math.max(...persona.buckets.map((x) => x.count), 1);
                  const isPeak = persona.peak?.key === b.key && b.count > 0;
                  return (
                    <View key={b.key} style={styles.hourCol}>
                      <Text
                        style={{
                          fontSize: 9.5,
                          height: 12,
                          color: isPeak ? palette.accent : palette.textFaint,
                          fontWeight: isPeak ? '800' : '500',
                        }}
                      >
                        {b.count}
                      </Text>
                      <View style={[styles.hourTrack, { backgroundColor: palette.surfaceAlt }]}>
                        <View
                          style={[
                            styles.hourFill,
                            {
                              height: `${Math.max((b.count / max) * 100, b.count > 0 ? 10 : 4)}%`,
                              backgroundColor: isPeak ? palette.accent : palette.border,
                            },
                          ]}
                        />
                      </View>
                      <Text style={{ fontSize: 9, color: palette.textFaint }}>
                        {t(`stats.hour.${b.key}`)}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* 阅读习惯三格 */}
              <Text style={[styles.subTitle, { color: palette.text }]}>{t('stats.habit')}</Text>
              <View style={styles.habitRow}>
                {[
                  { value: t('stats.habitStreak', { n: persona.streak }), label: t('stats.habitStreakLabel') },
                  { value: t('stats.habitDaily', { n: persona.dailyAvg.toFixed(1) }), label: t('stats.habitDailyLabel') },
                  { value: t('stats.habitInteraction', { n: Math.round(persona.interactionPct * 100) }), label: t('stats.habitInteractionLabel') },
                  { value: `${avgMinutesPerArticle} ${t('stats.minUnit')}`, label: t('stats.habitAvgArticleLabel') },
                ].map((cell) => (
                  <View key={cell.label} style={styles.habitCell}>
                    <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800' }}>
                      {cell.value}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>{cell.label}</Text>
                  </View>
                ))}
              </View>

              {/* 最爱读的来源（跟随所选范围） */}
              <Text style={[styles.subTitle, { color: palette.text }]}>{t('stats.topFeeds')}</Text>
              {persona.topFeeds.length === 0 ? (
                <Text style={{ color: palette.textFaint, fontSize: 12 }}>
                  {t('stats.topFeedsEmpty')}
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {persona.topFeeds.map((x) => (
                    <View key={x.id} style={{ gap: 3 }}>
                      <View style={styles.prefRow}>
                        <Text numberOfLines={1} style={[styles.prefLabel, { color: palette.text }]}>
                          {x.title}
                        </Text>
                        <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                          {Math.round(x.pct * 100)}% · {t('stats.articleCount', { n: x.count })}
                        </Text>
                      </View>
                      <View style={[styles.prefTrack, { backgroundColor: palette.surfaceAlt }]}>
                        <View
                          style={[
                            styles.prefFill,
                            {
                              width: `${Math.max(x.pct * 100, 2)}%`,
                              backgroundColor: x.color ?? palette.accent,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 内容分类偏好（跟随所选范围） */}
              <Text style={[styles.subTitle, { color: palette.text }]}>{t('stats.catPref')}</Text>
              {persona.catPref.length === 0 ? (
                <Text style={{ color: palette.textFaint, fontSize: 12 }}>
                  {t('stats.catPrefEmpty')}
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {persona.catPref.map((c) => (
                    <View key={c.name} style={{ gap: 3 }}>
                      <View style={styles.prefRow}>
                        <Text numberOfLines={1} style={[styles.prefLabel, { color: palette.text }]}>
                          {c.name === '__uncat__' ? t('stats.uncat') : c.name}
                        </Text>
                        <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                          {Math.round(c.pct * 100)}%
                        </Text>
                      </View>
                      <View style={[styles.prefTrack, { backgroundColor: palette.surfaceAlt }]}>
                        <View
                          style={[
                            styles.prefFill,
                            {
                              width: `${Math.max(c.pct * 100, 2)}%`,
                              backgroundColor: palette.accent,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 收藏 & 笔记倾向 */}
              <Text style={[styles.subTitle, { color: palette.text }]}>{t('stats.savedNotePref')}</Text>
              <View style={styles.savedRow}>
                <View style={[styles.savedChip, { backgroundColor: palette.surfaceAlt }]}>
                  <Ionicons name="star" size={13} color={palette.accent} />
                  <Text style={{ color: palette.text, fontSize: 12 }}>
                    {t('stats.starredCount', { n: persona.starredTotal })}
                  </Text>
                </View>
                <View style={[styles.savedChip, { backgroundColor: palette.surfaceAlt }]}>
                  <Ionicons name="create-outline" size={13} color={palette.accent} />
                  <Text style={{ color: palette.text, fontSize: 12 }}>
                    {t('stats.noteCount', { n: persona.notesInRange })}
                  </Text>
                </View>
              </View>
            </>
          )}
        </View>
        </StatReveal>

        {/* 活跃热力：最近 5 周，GitHub contributions 风格 */}
        <StatReveal index={7} intro={intro}>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.overviewRow}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('stats.heatmapTitle')}</Text>
            <View style={styles.heatLegend}>
              <Text style={{ color: palette.textFaint, fontSize: 10 }}>{t('stats.heatLow')}</Text>
              <View style={styles.heatLegendCells}>
                {[0.15, 0.4, 0.7, 1].map((o) => (
                  <View
                    key={o}
                    style={[styles.heatLegendCell, { backgroundColor: palette.accent, opacity: o }]}
                  />
                ))}
              </View>
              <Text style={{ color: palette.textFaint, fontSize: 10 }}>{t('stats.heatHigh')}</Text>
            </View>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 2 }}
          >
            <View>
              <View style={styles.heatMonths}>
                {heatmap.monthLabels.map((m) => (
                  <Text
                    key={`${m.col}-${m.label}`}
                    style={[styles.heatMonth, { left: m.col * (HEAT_CELL + HEAT_GAP) }]}
                  >
                    {m.label}
                  </Text>
                ))}
              </View>
              <View style={styles.heatGrid}>
                {heatmap.cols.map((col, ci) => (
                  <View key={ci} style={styles.heatCol}>
                    {col.map((cell) => {
                      const level = cell.ms <= 0 ? 0 : cell.ms < 15 * 60_000 ? 1 : cell.ms < 45 * 60_000 ? 2 : 3;
                      const opacity = [0, 0.28, 0.55, 0.8][level];
                      return (
                        <View
                          key={cell.key}
                          style={[
                            styles.heatCell,
                            cell.future
                              ? styles.heatCellFuture
                              : {
                                  backgroundColor: level > 0 ? palette.accent : palette.surfaceAlt,
                                  opacity: level > 0 ? opacity : 1,
                                },
                          ]}
                        />
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
          <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
            {t('stats.heatSummary', {
              days: heatmap.cols.flat().filter((c) => !c.future && c.ms > 0).length,
              streak: persona.streak,
              duration: formatDuration(
                usageStats.reduce((acc, st) => acc + st.openMs, 0)
              ),
            })}
          </Text>
        </View>
        </StatReveal>

        {usageStats.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 18, textAlign: 'center' }}>
            {t('stats.noData')}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

/** 月历网格：自建跨平台日期选择，点击选日期、可翻月（无第三方依赖） */
function MonthGrid({
  year,
  month,
  onPick,
  onPrev,
  onNext,
  selected,
  start,
  end,
}: {
  year: number;
  month: number;
  onPick: (d: Date) => void;
  onPrev: () => void;
  onNext: () => void;
  selected: Date | null;
  start: Date | null;
  end: Date | null;
}) {
  const { palette } = useStore();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = new Date(year, month, 1).getDay();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const inRange = (d: Date) => {
    if (!start || !end) return false;
    const k = dateKey(d);
    return k >= dateKey(start) && k <= dateKey(end);
  };
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.monthNav}>
        <Pressable onPress={onPrev} hitSlop={8}>
          <Ionicons name="chevron-back" size={18} color={palette.text} />
        </Pressable>
        <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
          {year}年{month + 1}月
        </Text>
        <Pressable onPress={onNext} hitSlop={8}>
          <Ionicons name="chevron-forward" size={18} color={palette.text} />
        </Pressable>
      </View>
      <View style={styles.monthWeek}>
        {weekdays.map((w) => (
          <Text
            key={w}
            style={{ flex: 1, textAlign: 'center', color: palette.textFaint, fontSize: 10 }}
          >
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.monthGrid}>
        {cells.map((d, i) => {
          if (d === null) return <View key={i} style={styles.dayCell} />;
          const date = new Date(year, month, d);
          const isSel = selected != null && dateKey(selected) === dateKey(date);
          const inR = inRange(date);
          return (
            <Pressable key={i} style={styles.dayCell} onPress={() => onPick(date)}>
              <View
                style={[
                  styles.dayInner,
                  inR && !isSel && { backgroundColor: palette.accentSoft },
                  isSel && { backgroundColor: palette.accent },
                ]}
              >
                <Text
                  style={{
                    color: isSel ? palette.accentText : palette.text,
                    fontSize: 12,
                    fontWeight: isSel ? '700' : '500',
                  }}
                >
                  {d}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  headerTitle: {
    fontSize: typeScale.title,
    fontWeight: '800',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segRow: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.pill,
    gap: 4,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  heroValue: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
  heroLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: space.md,
    paddingTop: space.md,
  },
  heroCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barValue: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 12,
    height: 12,
  },
  barTrack: {
    width: '100%',
    maxWidth: 26,
    height: BAR_TRACK_HEIGHT,
    justifyContent: 'flex-end',
    borderRadius: 6,
    backgroundColor: 'transparent',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 9,
  },
  subTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: space.sm,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  prefLabel: {
    flex: 1,
    fontSize: 12.5,
  },
  prefTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  prefFill: {
    height: 6,
    borderRadius: 3,
  },
  savedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  personaHero: {
    borderRadius: radius.md,
    padding: space.md + 2,
    gap: space.sm,
  },
  personaTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  personaInsight: {
    fontSize: 12,
    lineHeight: 18,
  },
  mixStrip: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    gap: 1,
  },
  mixLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  mixLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '45%',
  },
  mixLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  deltaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  heatLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heatLegendCells: {
    flexDirection: 'row',
    gap: 2,
  },
  heatLegendCell: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  heatGrid: {
    flexDirection: 'row',
    gap: HEAT_GAP,
  },
  heatMonths: {
    position: 'relative',
    height: 14,
    marginBottom: 2,
  },
  heatMonth: {
    position: 'absolute',
    fontSize: 9.5,
  },
  heatCol: {
    gap: 3,
  },
  heatCell: {
    width: HEAT_CELL,
    height: HEAT_CELL,
    borderRadius: 4,
  },
  heatCellFuture: {
    width: HEAT_CELL,
    height: HEAT_CELL,
    opacity: 0,
  },
  personaTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  personaTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  personaEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  hourRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  hourCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  hourTrack: {
    width: '100%',
    maxWidth: 30,
    height: 52,
    justifyContent: 'flex-end',
    borderRadius: 5,
    overflow: 'hidden',
  },
  hourFill: {
    width: '100%',
    borderRadius: 5,
  },
  habitRow: {
    flexDirection: 'row',
    gap: 8,
  },
  habitCell: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 6,
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  customPanel: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.md,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customField: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthWeek: {
    flexDirection: 'row',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: 2,
  },
  dayInner: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  customActions: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
  },
  customBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
});


/** 卡片入场容器：按 index 依次淡入上移（配合 intro 0→1） */
function StatReveal({
  index,
  intro,
  children,
}: {
  index: number;
  intro: Animated.Value;
  children: React.ReactNode;
}) {
  const start = Math.min(index * 0.09, 0.72);
  const end = Math.min(start + 0.28, 1);
  const opacity = intro.interpolate({
    inputRange: [start, end],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const translateY = intro.interpolate({
    inputRange: [start, end],
    outputRange: [22, 0],
    extrapolate: 'clamp',
  });
  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}
