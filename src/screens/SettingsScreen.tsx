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
import { OpmlModal } from '../components/OpmlModal';
import { ScreenHeader } from '../components/ScreenHeader';
import { WebDavModal } from '../components/WebDavModal';
import { buildOpml } from '../lib/opml';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { ThemeMode } from '../theme';
import type { ReaderFont } from '../types';

const THEME_MODES: {
  key: ThemeMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'system', label: '跟随系统', icon: 'contrast-outline', activeIcon: 'contrast' },
  { key: 'light', label: '浅色', icon: 'sunny-outline', activeIcon: 'sunny' },
  { key: 'dark', label: '深色', icon: 'moon-outline', activeIcon: 'moon' },
];

const FONTS: { key: ReaderFont; label: string; size: number }[] = [
  { key: 'small', label: '小', size: 11.5 },
  { key: 'normal', label: '标准', size: 12.5 },
  { key: 'large', label: '大', size: 14.5 },
];

export function SettingsScreen({ onAddFeed }: { onAddFeed: () => void }) {
  const {
    palette,
    themeMode,
    setThemeMode,
    readerFont,
    setReaderFont,
    feeds,
    autoHideTabBar,
    setAutoHideTabBar,
    refreshAll,
    refreshing,
    resetLocal,
    showToast,
  } = useStore();
  const insets = useSafeAreaInsets();
  const [opmlVisible, setOpmlVisible] = useState(false);
  const [webdavVisible, setWebdavVisible] = useState(false);

  const exportOpml = async () => {
    if (feeds.length === 0) return;
    const opml = buildOpml(
      feeds.map((feed) => ({ title: feed.title, url: feed.url, siteUrl: feed.siteUrl }))
    );
    try {
      await Share.share({ title: 'drift-subscriptions.opml', message: opml });
    } catch {
      showToast('导出失败，请稍后再试');
    }
  };

  const confirmReset = () => {
    Alert.alert('恢复示例数据', '会清空当前订阅与阅读记录，并回到内置示例。', [
      { text: '取消', style: 'cancel' },
      { text: '恢复', style: 'destructive', onPress: () => resetLocal() },
    ]);
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xs,
          paddingBottom: 86 + insets.bottom,
        }}
      >
      <ScreenHeader eyebrow="SETTINGS" title="设置" subtitle="本地优先，没有账号，没有追踪" />

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>外观</Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <View style={styles.row}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowTitle, { color: palette.text }]}>主题</Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {THEME_MODES.find((mode) => mode.key === themeMode)?.label}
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
                  accessibilityLabel={`切换主题为${mode.label}`}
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
            <Text style={[styles.rowTitle, { color: palette.text }]}>阅读字号</Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              {FONTS.find((item) => item.key === readerFont)?.label}
            </Text>
          </View>
          <View style={[styles.seg, { backgroundColor: palette.surfaceAlt }]}>
            {FONTS.map((item) => {
              const active = readerFont === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={`阅读字号切换为${item.label}`}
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
                    {item.label}
                  </Text>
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
            <Text style={[styles.rowTitle, { color: palette.text }]}>自动隐藏标签栏</Text>
            <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
              下滑隐藏，上滑显示
            </Text>
          </View>
          <View
            style={[
              styles.switchTrack,
              {
                backgroundColor: autoHideTabBar ? palette.accent : palette.surfaceAlt,
                borderColor: autoHideTabBar ? palette.accent : palette.border,
              },
            ]}
          >
            <View
              style={[
                styles.switchKnob,
                {
                  backgroundColor: autoHideTabBar ? '#FFFFFF' : palette.textMuted,
                  transform: [{ translateX: autoHideTabBar ? 20 : 0 }],
                },
              ]}
            />
          </View>
        </Pressable>
      </View>

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>阅读</Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <Row
          palette={palette}
          title="立即同步全部订阅"
          detail={refreshing ? '正在抓取…' : `${feeds.length} 个订阅源`}
          onPress={refreshAll}
          disabled={refreshing}
        />
        <Divider palette={palette} />
        <Row palette={palette} title="添加订阅源" detail="RSS / Atom" onPress={onAddFeed} />
      </View>

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>数据</Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <Row
          palette={palette}
          title="导入 OPML"
          detail="从其他阅读器迁移"
          onPress={() => setOpmlVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title="导出 OPML"
          detail={`${feeds.length} 个订阅源`}
          onPress={exportOpml}
          disabled={feeds.length === 0}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title="WebDAV 备份与恢复"
          detail="手动上传 / 恢复"
          onPress={() => setWebdavVisible(true)}
        />
        <Divider palette={palette} />
        <Row
          palette={palette}
          title="恢复示例数据"
          detail="清空本地缓存"
          onPress={confirmReset}
          danger
        />
      </View>

      <View
        style={[
          styles.about,
          { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.aboutTitle, { color: palette.text }]}>Drift</Text>
        <Text style={[styles.aboutText, { color: palette.textMuted }]}>
          一个本地优先的 RSS 阅读器。订阅、已读与收藏都存在设备上；你添加的订阅源由本机直接抓取与解析，没有中间服务器。
        </Text>
        <Text style={[styles.version, { color: palette.textFaint }]}>Version 1.0.0 · Expo + RN</Text>
      </View>
    </ScrollView>

      <OpmlModal visible={opmlVisible} onClose={() => setOpmlVisible(false)} />
      <WebDavModal visible={webdavVisible} onClose={() => setWebdavVisible(false)} />
    </>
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
      <Text style={{ color: danger ? palette.danger : palette.text, fontSize: 14.5, fontWeight: '600' }}>
        {title}
      </Text>
      <View style={styles.rowRight}>
        {detail ? (
          <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>{detail}</Text>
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
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchKnob: {
    width: 20,
    height: 20,
    borderRadius: 10,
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
  about: {
    marginHorizontal: space.xl,
    marginTop: space.xl,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space.sm,
  },
  aboutTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  aboutText: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  version: {
    fontSize: 11,
    marginTop: space.xs,
  },
});