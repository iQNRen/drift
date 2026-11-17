import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { ThemeMode } from '../theme';

const MODES: { key: ThemeMode; label: string }[] = [
  { key: 'system', label: '跟随系统' },
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '深色' },
];

export function SettingsScreen({ onAddFeed }: { onAddFeed: () => void }) {
  const {
    palette,
    themeMode,
    setThemeMode,
    feeds,
    articles,
    refreshAll,
    refreshing,
    markAllRead,
    resetLocal,
  } = useStore();
  const insets = useSafeAreaInsets();

  const unread = articles.filter((a) => !a.read).length;

  const confirmReset = () => {
    Alert.alert('恢复示例数据', '会清空当前订阅与阅读记录，并回到内置示例。', [
      { text: '取消', style: 'cancel' },
      { text: '恢复', style: 'destructive', onPress: () => resetLocal() },
    ]);
  };

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: insets.top + space.xs,
        paddingBottom: 120 + insets.bottom,
      }}
    >
      <ScreenHeader eyebrow="SETTINGS" title="设置" subtitle="本地优先，没有账号，没有追踪" />

      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>外观</Text>
      <View
        style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <View style={styles.modeRow}>
          {MODES.map((mode) => {
            const active = themeMode === mode.key;
            return (
              <Pressable
                key={mode.key}
                onPress={() => setThemeMode(mode.key)}
                style={({ pressed }) => [
                  styles.modePill,
                  {
                    backgroundColor: active ? palette.text : palette.surfaceAlt,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? palette.bg : palette.textMuted,
                    fontSize: 12.5,
                    fontWeight: '700',
                  }}
                >
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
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
        <Row
          palette={palette}
          title="全部标为已读"
          detail={unread > 0 ? `还有 ${unread} 篇未读` : '没有未读文章'}
          onPress={markAllRead}
          disabled={unread === 0}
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
  modeRow: {
    flexDirection: 'row',
    gap: space.sm,
    padding: space.md,
  },
  modePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radius.pill,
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