import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ScreenHeader } from '../components/ScreenHeader';
import { useI18n } from '../lib/i18n';
import { useTabBarHide } from '../lib/useTabBarHide';
import { useStore } from '../store';
import { radius, space } from '../theme';
import { AboutScreen } from './AboutScreen';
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
  const { palette } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);

  const appName = Constants.expoConfig?.name ?? 'drift';
  const version = Constants.expoConfig?.version ?? '1.0.0';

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
        <ScreenHeader eyebrow="ME" title={t('tab.me')} subtitle={t('me.subtitle')} />

        {/* 个人卡片 */}
        <View
          style={[styles.profile, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <View style={[styles.avatar, { backgroundColor: palette.accentSoft }]}>
            <Ionicons name="person" size={26} color={palette.accent} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.appName, { color: palette.text }]}>{appName}</Text>
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>
              {t('me.tagline')} · {t('about.version')} {version}
            </Text>
          </View>
        </View>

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
            onPress={() => setMigrateOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="qr-code-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {t('settings.migrateScan')}
              </Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('me.migrateDetail')}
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

      {/* 从「我的」进入的设置/统计/扫码/关于：全屏覆盖 + 返回箭头 */}
      {settingsOpen ? (
        <SettingsScreen onAddFeed={onAddFeed} onClose={() => setSettingsOpen(false)} />
      ) : null}
      {statsOpen ? <StatsScreen visible onClose={() => setStatsOpen(false)} /> : null}
      {migrateOpen ? <MigrateScreen visible onClose={() => setMigrateOpen(false)} /> : null}
      {aboutOpen ? <AboutScreen visible onClose={() => setAboutOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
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
  appName: {
    fontSize: 17,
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
});
