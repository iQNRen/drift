import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ScreenHeader } from '../components/ScreenHeader';
import { Tip } from '../components/Tip';
import { useI18n } from '../lib/i18n';
import { computePersona, computeStreak } from '../lib/persona';
import { useTabBarHide } from '../lib/useTabBarHide';
import { useStore } from '../store';
import { radius, space } from '../theme';
import { AboutScreen } from './AboutScreen';
import { FeedbackScreen } from './FeedbackScreen';
import { MigrateScreen } from './MigrateScreen';
import { SettingsScreen } from './SettingsScreen';
import { StatsScreen } from './StatsScreen';

export function MeScreen({
  onAddFeed,
  onTabBarVisibility,
}: {
  onAddFeed: () => void;
  onTabBarVisibility?: (hidden: boolean) => void;
}) {
  const { palette, articles, feeds, categories, notes, usageStats } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);

  const appName = Constants.expoConfig?.name ?? 'drift';
  const version = Constants.expoConfig?.version ?? '1.0.0';

  // 身份卡的实时阅读数据 + 全量画像（身份卡与统计页共用同一引擎）
  const readTotal = articles.filter((a) => a.read).length;
  const unread = articles.length - readTotal;
  const starred = articles.filter((a) => a.starred).length;
  const todayKey = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);
  const streak = useMemo(
    () => computeStreak(usageStats, todayKey),
    [usageStats, todayKey]
  );
  // 当天 23:59:59，从 todayKey 推导（纯函数，避免渲染期取系统时间）
  const endOfToday = useMemo(() => new Date(`${todayKey}T23:59:59`).getTime(), [todayKey]);
  const persona = useMemo(
    () =>
      computePersona({
        articles,
        feeds,
        categories,
        notes,
        usageStats,
        startMs: 0,
        endMs: endOfToday,
        todayKey,
      }),
    [articles, feeds, categories, notes, usageStats, endOfToday, todayKey]
  );
  const personaIcon =
    !persona.enough
      ? 'person'
      : persona.timeKey === 'night' || persona.timeKey === 'evening'
        ? 'moon'
        : 'sunny';

  return (
    <>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xs,
          paddingBottom: 86 + insets.bottom,
        }}
        onScroll={handleTabBarHide}
        scrollEventThrottle={24}
      >
        <ScreenHeader
          eyebrow="ME"
          title={t('tab.me')}
          subtitle={t('me.subtitle')}
          right={
            <Tip label={t('settings.migrateScan')}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('settings.migrateScan')}
                onPress={() => setMigrateOpen(true)}
                style={({ pressed }) => [
                  styles.headerIcon,
                  { backgroundColor: palette.surface, borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Ionicons name="qr-code-outline" size={17} color={palette.text} />
              </Pressable>
            </Tip>
          }
        />

        {/* 阅读身份卡：画像即身份；点按看完整统计 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('stats.title')}
          onPress={() => setStatsOpen(true)}
          style={({ pressed }) => [
            styles.profile,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: palette.accentSoft }]}>
            <Ionicons
              name={personaIcon as keyof typeof Ionicons.glyphMap}
              size={26}
              color={palette.accent}
            />
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <View style={styles.nameRow}>
              <Text
                numberOfLines={1}
                style={[styles.personaTitle, { color: palette.text }]}
              >
                {persona.enough
                  ? [
                      t(`stats.personaTime.${persona.timeKey}`),
                      persona.topic ?? t('stats.personaTopicGeneral'),
                      t(`stats.personaDepth.${persona.depthKey}`),
                    ].join(' · ')
                  : appName}
              </Text>
              <Text
                style={[
                  styles.versionChip,
                  { color: palette.textFaint, backgroundColor: palette.surfaceAlt },
                ]}
              >
                v{version}
              </Text>
            </View>
            <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 12 }}>
              {persona.enough
                ? t('me.readingSummary', { feeds: feeds.length, read: readTotal, unread })
                : t('me.tagline')}
            </Text>
            <View style={styles.chipRow}>
              <View style={[styles.miniChip, { backgroundColor: palette.accentSoft }]}>
                <Ionicons name="flame" size={11} color={palette.accent} />
                <Text style={{ color: palette.accent, fontSize: 10.5, fontWeight: '700' }}>
                  {t('stats.habitStreak', { n: streak })}
                </Text>
              </View>
              <View style={[styles.miniChip, { backgroundColor: palette.surfaceAlt }]}>
                <Ionicons name="star" size={11} color={palette.textMuted} />
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                  {t('stats.starredCount', { n: starred })}
                </Text>
              </View>
              <View style={[styles.miniChip, { backgroundColor: palette.surfaceAlt }]}>
                <Ionicons name="create-outline" size={11} color={palette.textMuted} />
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                  {t('stats.noteCount', { n: notes.length })}
                </Text>
              </View>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
        </Pressable>

        {/* 功能入口 */}
        <View
          style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => setStatsOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="stats-chart-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{t('stats.title')}</Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('settings.statsDetail')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setSettingsOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="options-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{t('tab.settings')}</Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('me.settingsDetail')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setAboutOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="information-circle-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{t('about.title')}</Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('about.version')} {version}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
        </View>
      </ScrollView>

      {/* 从「我的」进入的设置/统计/扫码/关于：全屏 Modal（RN Modal 天然盖住底部 TabBar） */}
      {settingsOpen ? (
        <FullScreenModal visible onClose={() => setSettingsOpen(false)}>
          <SettingsScreen onAddFeed={onAddFeed} onClose={() => setSettingsOpen(false)} />
        </FullScreenModal>
      ) : null}
      {statsOpen ? (
        <FullScreenModal visible onClose={() => setStatsOpen(false)}>
          <StatsScreen visible onClose={() => setStatsOpen(false)} />
        </FullScreenModal>
      ) : null}
      {migrateOpen ? (
        <FullScreenModal visible onClose={() => setMigrateOpen(false)}>
          <MigrateScreen visible onClose={() => setMigrateOpen(false)} />
        </FullScreenModal>
      ) : null}
      {aboutOpen ? (
        <AboutScreen
          visible
          onClose={() => setAboutOpen(false)}
          onOpenFeedback={() => {
            setAboutOpen(false);
            // 等 About 的 slide 关闭动画结束再打开反馈表单，避免两个 Modal 叠加
            setTimeout(() => setFeedbackOpen(true), 300);
          }}
        />
      ) : null}
      {feedbackOpen ? (
        <FullScreenModal visible onClose={() => setFeedbackOpen(false)}>
          <FeedbackScreen visible onClose={() => setFeedbackOpen(false)} />
        </FullScreenModal>
      ) : null}
    </>
  );
}

/** 全屏覆盖 Modal：RN Modal 渲染在最顶层，盖住底部 TabBar（非 tab 页面不显示 tabbar） */
function FullScreenModal({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useStore();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.fullScreen, { backgroundColor: palette.bg }]}>{children}</View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    marginHorizontal: space.xl,
    marginTop: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionChip: {
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  appName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  personaTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  group: {
    marginHorizontal: space.xl,
    marginTop: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md + 2,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowDetail: {
    fontSize: 11.5,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  fullScreen: {
    flex: 1,
  },
});
