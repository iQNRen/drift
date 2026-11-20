import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ScreenHeader } from '../components/ScreenHeader';
import { Tip } from '../components/Tip';
import { useI18n } from '../lib/i18n';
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
  const { palette } = useStore();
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
  fullScreen: {
    flex: 1,
  },
});
