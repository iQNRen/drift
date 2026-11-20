import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MigrateScreen } from './MigrateScreen';
import { OpmlModal } from '../components/OpmlModal';
import { ScreenHeader } from '../components/ScreenHeader';
import { Switch } from '../components/Switch';
import { WebDavModal } from '../components/WebDavModal';
import { MonitoringModal } from '../components/MonitoringModal';
import { RemoteConfigModal } from '../components/RemoteConfigModal';
import { AiSettingsScreen } from './AiSettingsScreen';
import { FeedbackScreen } from './FeedbackScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { PluginsScreen } from './PluginsScreen';
import { AgentBridgeScreen } from './AgentBridgeScreen';
import { useI18n, type I18nKey, type Locale } from '../lib/i18n';
import { buildOpml } from '../lib/opml';
import { useStore } from '../store';
import { accentTextOn, FEED_COLORS, radius, space, typeScale } from '../theme';
import type { ThemeMode } from '../theme';
import type { ReaderFont } from '../types';

const THEME_MODES: {
  key: ThemeMode;
  labelKey: I18nKey;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'system', labelKey: 'settings.themeSystem', icon: 'contrast-outline', activeIcon: 'contrast' },
  { key: 'light', labelKey: 'settings.themeLight', icon: 'sunny-outline', activeIcon: 'sunny' },
  { key: 'dark', labelKey: 'settings.themeDark', icon: 'moon-outline', activeIcon: 'moon' },
];

const FONTS: { key: ReaderFont; labelKey: I18nKey; size: number }[] = [
  { key: 'small', labelKey: 'settings.fontSmall', size: 11.5 },
  { key: 'normal', labelKey: 'settings.fontNormal', size: 12.5 },
  { key: 'large', labelKey: 'settings.fontLarge', size: 14.5 },
];

const LANGUAGES: { key: Locale; labelKey: I18nKey }[] = [
  { key: 'zh', labelKey: 'settings.languageZh' },
  { key: 'en', labelKey: 'settings.languageEn' },
];

export function SettingsScreen({
  onAddFeed,
  onClose,
}: {
  onAddFeed: () => void;
  /** 从「我的」页进入时提供，显示返回箭头并全屏覆盖 */
  onClose?: () => void;
}) {
  const {
    palette,
    themeMode,
    setThemeMode,
    readerFont,
    setReaderFont,
    feeds,
    autoHideTabBar,
    setAutoHideTabBar,
    accentColor,
    setAccentColor,
    aiSummary,
    setAiSummary,
    aiConfig,
    refreshAll,
    refreshing,
    resetLocal,
    showToast,
  } = useStore();
  const { locale, setLocale, t } = useI18n();
  const insets = useSafeAreaInsets();
  const [opmlVisible, setOpmlVisible] = useState(false);
  const [migrateVisible, setMigrateVisible] = useState(false);
  const [webdavVisible, setWebdavVisible] = useState(false);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [notifyVisible, setNotifyVisible] = useState(false);
  const [pluginsVisible, setPluginsVisible] = useState(false);
  const [agentBridgeVisible, setAgentBridgeVisible] = useState(false);
  const [aiVisible, setAiVisible] = useState(false);
  const [monitoringVisible, setMonitoringVisible] = useState(false);
  const [remoteVisible, setRemoteVisible] = useState(false);

  const exportOpml = async () => {
    if (feeds.length === 0) return;
    const opml = buildOpml(
      feeds.map((feed) => ({ title: feed.title, url: feed.url, siteUrl: feed.siteUrl }))
    );
    try {
      await Share.share({ title: 'drift-subscriptions.opml', message: opml });
    } catch {
      showToast(t('settings.exportFailed'));
    }
  };

  const confirmReset = () => {
    Alert.alert(t('settings.resetTitle'), t('settings.resetMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.resetData'), style: 'destructive', onPress: () => resetLocal() },
    ]);
  };

  const content = (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: onClose ? space.md : insets.top + space.xs,
          paddingBottom: 86 + insets.bottom,
        }}
      >
      {!onClose ? (
        <ScreenHeader
          eyebrow={t('settings.eyebrow')}
          title={t('settings.title')}
          subtitle={t('settings.subtitle')}
        />
      ) : null}

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        {t('settings.groupAppearance')}
      </Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <View style={styles.row}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>{t('settings.theme')}</Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {t(THEME_MODES.find((mode) => mode.key === themeMode)?.labelKey ?? 'settings.themeSystem')}
            </Text>
          </View>
          {/* 图标分段切换：跟随系统 / 浅色 / 深色 */}
          <View style={[styles.seg, { backgroundColor: palette.surfaceAlt }]}>
            {THEME_MODES.map((mode) => {
              const active = themeMode === mode.key;
              return (
                <Pressable
                  key={mode.key}
                  accessibilityRole="button"
                  accessibilityLabel={t(mode.labelKey)}
                  accessibilityState={{ selected: active }}
                  onPress={() => setThemeMode(mode.key)}
                  style={({ pressed }) => [
                    styles.segBtn,
                    active && { backgroundColor: palette.text },
                    { opacity: pressed && !active ? 0.6 : 1 },
                  ]}
                >
                  <Ionicons
                    name={active ? mode.activeIcon : mode.icon}
                    size={14}
                    color={active ? palette.bg : palette.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
        <Divider palette={palette} />
        <View style={styles.row}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>
              {t('settings.readerFont')}
            </Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {t(FONTS.find((item) => item.key === readerFont)?.labelKey ?? 'settings.fontNormal')}
            </Text>
          </View>
          <View style={[styles.seg, { backgroundColor: palette.surfaceAlt }]}>
            {FONTS.map((item) => {
              const active = readerFont === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={t(item.labelKey)}
                  accessibilityState={{ selected: active }}
                  onPress={() => setReaderFont(item.key)}
                  style={({ pressed }) => [
                    styles.segBtn,
                    active && { backgroundColor: palette.text },
                    { opacity: pressed && !active ? 0.6 : 1 },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? palette.bg : palette.textMuted,
                      fontSize: Math.min(item.size, 13),
                      fontWeight: '700',
                    }}
                  >
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Divider palette={palette} />
        <View style={styles.row}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>
              {t('settings.language')}
            </Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {locale === 'en' ? t('settings.languageEn') : t('settings.languageZh')}
            </Text>
          </View>
          <View style={[styles.seg, { backgroundColor: palette.surfaceAlt }]}>
            {LANGUAGES.map((item) => {
              const active = locale === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={t(item.labelKey)}
                  accessibilityState={{ selected: active }}
                  onPress={() => setLocale(item.key)}
                  style={({ pressed }) => [
                    styles.segBtn,
                    active && { backgroundColor: palette.text },
                    { opacity: pressed && !active ? 0.6 : 1 },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? palette.bg : palette.textMuted,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Divider palette={palette} />
        {/* 强调色：标题与色板上下排布，窄屏不会被色板挤压 */}
        <View style={styles.accentRow}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>
              {t('settings.accentColor')}
            </Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {t('settings.accentColorDesc')}
            </Text>
          </View>
          <View style={styles.swatchRow}>
            {[
              { key: null as string | null, color: palette.accent, label: t('settings.accentDefault') },
              ...FEED_COLORS.map((c) => ({ key: c as string | null, color: c, label: c })),
            ].map((swatch) => {
              const selected = swatch.key === null ? !accentColor : accentColor === swatch.key;
              return (
                <Pressable
                  key={swatch.label}
                  accessibilityRole="button"
                  accessibilityLabel={swatch.label}
                  accessibilityState={{ selected }}
                  onPress={() => setAccentColor(swatch.key)}
                  style={[
                    styles.swatch,
                    selected && { borderColor: palette.text, borderWidth: 2 },
                  ]}
                >
                  <View style={[styles.swatchDot, { backgroundColor: swatch.color }]}>
                    {selected ? (
                      <Ionicons name="checkmark" size={12} color={accentTextOn(swatch.color)} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Divider palette={palette} />
        <Pressable
          onPress={() => setAutoHideTabBar(!autoHideTabBar)}
          accessibilityRole="switch"
          accessibilityState={{ checked: autoHideTabBar }}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>
              {t('settings.autoHideTabBar')}
            </Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {t('settings.autoHideTabBarDetail')}
            </Text>
          </View>
          <Switch value={autoHideTabBar} onValueChange={setAutoHideTabBar} palette={palette} />
        </Pressable>
        <Divider palette={palette} />
        <Pressable
          onPress={() => setAiSummary(!aiSummary)}
          accessibilityRole="switch"
          accessibilityState={{ checked: aiSummary }}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>
              {t('settings.aiSummary')}
            </Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {t('settings.aiSummaryDetail')}
            </Text>
          </View>
          <Switch value={aiSummary} onValueChange={setAiSummary} palette={palette} />
        </Pressable>
      </View>

      {/* 快捷键（web 端） */}
      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        {t('settings.shortcuts')}
      </Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        {[
          { label: t('settings.shortcutTabs'), keys: ['1', '2', '3', '4'] },
          { label: t('settings.shortcutRefresh'), keys: ['R'] },
          { label: t('settings.shortcutSearch'), keys: ['/'] },
          { label: t('settings.shortcutNext'), keys: ['J'] },
          { label: t('settings.shortcutPrev'), keys: ['K'] },
          { label: t('settings.shortcutMarkAll'), keys: ['A'] },
        ].map((item) => (
          <View key={item.label} style={styles.shortcutRow}>
            <Text numberOfLines={1} style={{ color: palette.text, fontSize: 12.5, flex: 1 }}>
              {item.label}
            </Text>
            <View style={styles.keycapRow}>
              {item.keys.map((key) => (
                <View
                  key={key}
                  style={[styles.keycap, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
                    {key}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
        <Text style={{ color: palette.textFaint, fontSize: 10 }}>
          {t('settings.shortcutsWebOnly')}
        </Text>
      </View>

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        {t('settings.groupAi')}
      </Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <Row
          palette={palette}
          title={t('settings.groupAi')}
          detail={
            aiConfig.baseUrl
              ? `${aiConfig.model || t('settings.aiCurrentFree')} · ${aiConfig.baseUrl}`
              : t('settings.aiCurrentFree')
          }
          onPress={() => setAiVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.notify')}
          detail={t('settings.notifyDetail')}
          onPress={() => setNotifyVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.plugins')}
          detail={t('settings.pluginsDetail')}
          onPress={() => setPluginsVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.agentBridge')}
          detail={t('settings.agentBridgeDetail')}
          onPress={() => setAgentBridgeVisible(true)}
        />
      </View>

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        {t('settings.groupReading')}
      </Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <Row
          palette={palette}
          title={t('settings.syncAll')}
          detail={refreshing ? t('settings.syncing') : `${feeds.length} ${t('settings.feedCount')}`}
          onPress={refreshAll}
          disabled={refreshing}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.addFeed')}
          detail={t('settings.addFeedDetail')}
          onPress={onAddFeed}
        />
      </View>

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        {t('settings.groupData')}
      </Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <Row
          palette={palette}
          title={t('settings.importOpml')}
          detail={t('settings.importOpmlDetail')}
          onPress={() => setOpmlVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.exportOpml')}
          detail={`${feeds.length} ${t('settings.feedCount')}`}
          onPress={exportOpml}
          disabled={feeds.length === 0}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.migrateScan')}
          detail={t('me.migrateDetail')}
          onPress={() => setMigrateVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.webdavBackup')}
          detail={t('settings.webdavBackupDetail')}
          onPress={() => setWebdavVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('monitoring.title')}
          detail={t('monitoring.enableDetail')}
          onPress={() => setMonitoringVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('remote.title')}
          detail={t('remote.enableDetail')}
          onPress={() => setRemoteVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title={t('settings.resetData')}
          detail={t('settings.resetDataDetail')}
          onPress={confirmReset}
          danger
        />
      </View>
    </ScrollView>

      <OpmlModal visible={opmlVisible} onClose={() => setOpmlVisible(false)} />
      {migrateVisible ? (
        <MigrateScreen visible onClose={() => setMigrateVisible(false)} />
      ) : null}
      <WebDavModal visible={webdavVisible} onClose={() => setWebdavVisible(false)} />
      {feedbackVisible ? <FeedbackScreen visible onClose={() => setFeedbackVisible(false)} /> : null}
      {notifyVisible ? (
        <NotificationsScreen visible onClose={() => setNotifyVisible(false)} />
      ) : null}
      {pluginsVisible ? (
        <PluginsScreen visible onClose={() => setPluginsVisible(false)} />
      ) : null}
      {agentBridgeVisible ? (
        <AgentBridgeScreen visible onClose={() => setAgentBridgeVisible(false)} />
      ) : null}
      <MonitoringModal visible={monitoringVisible} onClose={() => setMonitoringVisible(false)} />
      <RemoteConfigModal visible={remoteVisible} onClose={() => setRemoteVisible(false)} />
      <AiSettingsScreen visible={aiVisible} onClose={() => setAiVisible(false)} />
    </>
  );

  if (!onClose) return content;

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
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('settings.title')}</Text>
        </View>
      </View>
      {content}
    </View>
  );
}

function Row({
  palette,
  title,
  detail,
  onPress,
  disabled,
  danger,
}: {
  palette: ReturnType<typeof useStore>['palette'];
  title: string;
  detail?: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.row, { opacity: disabled ? 0.4 : pressed ? 0.65 : 1 }]}
    >
      <Text
        numberOfLines={1}
        style={{
          color: danger ? palette.danger : palette.text,
          fontSize: 14.5,
          fontWeight: '600',
          flexShrink: 0,
        }}
      >
        {title}
      </Text>
      <View style={styles.rowRight}>
        {detail ? (
          <Text
            numberOfLines={1}
            style={{ color: palette.textMuted, fontSize: 12.5, flexShrink: 1 }}
          >
            {detail}
          </Text>
        ) : null}
        <Text style={{ color: palette.textFaint, fontSize: 15 }}>›</Text>
      </View>
    </Pressable>
  );
}

function Divider({ palette }: { palette: ReturnType<typeof useStore>['palette'] }) {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }} />;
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
  groupLabel: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.sm,
    fontSize: typeScale.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  group: {
    marginHorizontal: space.xl,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  accentRow: {
    paddingHorizontal: space.lg,
    paddingVertical: space.md + 2,
    gap: space.md,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: 7,
  },
  keycapRow: {
    flexDirection: 'row',
    gap: 4,
  },
  keycap: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowDetail: {
    fontSize: 11.5,
  },
  seg: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: radius.pill,
    gap: 2,
  },
  segBtn: {
    minWidth: 30,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 15,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});