import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { UsageStat } from '../types';

type StatsTab = 'today' | 'week' | 'month' | 'year';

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

export function StatsScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, usageStats } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<StatsTab>('week');

  const today = useMemo(() => dateKey(new Date()), []);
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
    return usageStats.filter((s) => s.date.startsWith(today.slice(0, 4)));
  }, [tab, usageStats, today]);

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
        label: tab === 'today' ? '今日' : `${d.getMonth() + 1}/${d.getDate()}`,
        value: stat?.openMs ?? 0,
      });
    }
    return days;
  }, [tab, range, usageStats]);

  const maxBar = Math.max(...bars.map((b) => b.value), 1);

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
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={palette.text} />
        </Pressable>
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
            ] as [StatsTab, string][]
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(key)}
                style={[styles.segItem, active && { backgroundColor: palette.surface }]}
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

        {/* 汇总卡片 */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.statGrid}>
            <View style={styles.statCell}>
              <Text style={[styles.statValue, { color: palette.text }]}>
                {formatDuration(total.openMs)}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {t('stats.duration')}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[styles.statValue, { color: palette.text }]}>{total.readCount}</Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {t('stats.read')}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[styles.statValue, { color: palette.text }]}>
                {total.refreshCount}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {t('stats.refresh')}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[styles.statValue, { color: palette.text }]}>{activeDays}</Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {t('stats.activeDays')}
              </Text>
            </View>
          </View>
        </View>

        {/* 时长柱状图 */}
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

        {/* 总结 */}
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

        {usageStats.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 18, textAlign: 'center' }}>
            {t('stats.noData')}
          </Text>
        ) : null}
      </ScrollView>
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
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statCell: {
    width: '50%',
    paddingVertical: space.sm,
    gap: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statLabel: {
    fontSize: 11.5,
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
});
