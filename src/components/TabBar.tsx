import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ViewInstance,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n, type I18nKey } from '../lib/i18n';
import { Tip } from './Tip';
import { useStore } from '../store';

export type TabKey = 'timeline' | 'feeds' | 'saved' | 'me';

type IoniconName = keyof typeof Ionicons.glyphMap;

const TABS: { key: TabKey; labelKey: I18nKey; icon: IoniconName; activeIcon: IoniconName }[] = [
  { key: 'timeline', labelKey: 'tab.timeline', icon: 'reader-outline', activeIcon: 'reader' },
  { key: 'feeds', labelKey: 'tab.feeds', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'saved', labelKey: 'tab.saved', icon: 'bookmark-outline', activeIcon: 'bookmark' },
  { key: 'me', labelKey: 'tab.me', icon: 'person-outline', activeIcon: 'person' },
];

const ITEM_WIDTH = 96;
const MIN_ITEM_WIDTH = 56;
const BAR_HEIGHT = 62;
const SHELL_PADDING = 6;

export function TabBar({
  active,
  onChange,
  badges,
  hidden,
}: {
  active: TabKey;
  onChange: (key: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
  hidden?: boolean;
}) {
  const { palette, isDark } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);
  const glassRef = useRef<ViewInstance>(null);
  const glassBg = isDark ? 'rgba(21,21,23,0.5)' : 'rgba(255,255,255,0.55)';
  const borderColor = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)';
  const activeIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.key === active)
  );

  // 尊重系统“减弱动态效果”设置
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // web 端纯 CSS 毛玻璃（backdrop-filter），不依赖任何原生模块
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = glassRef.current as unknown as { style?: Record<string, string> } | null;
    if (node?.style) {
      node.style.backdropFilter = 'blur(20px) saturate(170%)';
      node.style.webkitBackdropFilter = 'blur(20px) saturate(170%)';
    }
  }, []);

  // 常驻展开形态；窄屏按窗口宽度钳制，保证不溢出屏幕
  const itemWidth = Math.max(
    MIN_ITEM_WIDTH,
    Math.min(ITEM_WIDTH, Math.floor((winWidth - 24 - SHELL_PADDING * 2) / TABS.length))
  );

  // 选中指示器平滑移动；effect 清理时停掉上一次动画，快速连点不会互相干扰
  const [indicator] = useState(() => new Animated.Value(activeIndex));
  useEffect(() => {
    const anim = Animated.timing(indicator, {
      toValue: activeIndex,
      duration: reduceMotion ? 0 : 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [activeIndex, indicator, reduceMotion]);

  // 滚动自动隐藏：下滑整体滑出屏幕，上滑滑回来
  const [hideY] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(hideY, {
      toValue: hidden ? 1 : 0,
      duration: reduceMotion ? 0 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [hidden, hideY, reduceMotion]);
  const translateY = hideY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, BAR_HEIGHT + 44],
  });

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      style={[
        styles.wrap,
        { bottom: Math.max(insets.bottom, 12) + 20, transform: [{ translateY }] },
      ]}
    >
      <View
        ref={glassRef}
        style={[
          styles.shell,
          {
            height: BAR_HEIGHT,
            paddingHorizontal: SHELL_PADDING,
            borderRadius: BAR_HEIGHT / 2,
            backgroundColor: glassBg,
            borderColor,
          },
        ]}
      >
        {/* 选中指示器：宽度比 tab 小 2*padding，left 取 2*padding，与第一个 tab 居中对齐；
            每步位移等于 tab 间距 itemWidth，保证任意 tab 都居中 */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            {
              width: itemWidth - SHELL_PADDING * 2,
              height: BAR_HEIGHT - SHELL_PADDING * 2,
              borderRadius: (BAR_HEIGHT - SHELL_PADDING * 2) / 2,
              backgroundColor: palette.accentSoft,
              borderColor: palette.accent,
              left: SHELL_PADDING * 2,
              transform: [
                {
                  translateX: indicator.interpolate({
                    inputRange: [0, Math.max(1, TABS.length - 1)],
                    outputRange: [0, itemWidth * (TABS.length - 1)],
                  }),
                },
              ],
            },
          ]}
        />

        <View style={styles.items}>
          {TABS.map((tab) => {
            const isActive = tab.key === active;
            const badge = badges?.[tab.key] ?? 0;
            return (
              <Tip key={tab.key} label={t(tab.labelKey)} placement="top">
                <Pressable
                  accessibilityRole="tab"
                  accessibilityLabel={
                    badge > 0 && !isActive
                      ? `${t(tab.labelKey)}（${badge > 99 ? '99+' : badge}）`
                      : t(tab.labelKey)
                  }
                  accessibilityState={{ selected: isActive }}
                  onPress={() => onChange(tab.key)}
                  style={({ pressed }) => [
                    styles.item,
                    { width: itemWidth, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <View style={styles.iconWrap}>
                    <Ionicons
                      name={isActive ? tab.activeIcon : tab.icon}
                      size={19}
                      color={isActive ? palette.accent : palette.textFaint}
                    />
                    {badge > 0 && !isActive ? (
                      <View style={[styles.badge, { backgroundColor: palette.accent }]}>
                        <Text style={[styles.badgeText, { color: palette.accentText }]}>
                          {badge > 99 ? '99+' : badge}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.label,
                      {
                        color: isActive ? palette.accent : palette.textMuted,
                        fontWeight: isActive ? '700' : '500',
                      },
                    ]}
                  >
                    {t(tab.labelKey)}
                  </Text>
                </Pressable>
              </Tip>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    // 高于页内浮层（zIndex 10），设置/关于等页内页面打开时标签栏保持可见
    zIndex: 20,
  },
  shell: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  indicator: {
    position: 'absolute',
    borderWidth: 1,
  },
  items: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    height: '100%',
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -11,
    top: -5,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
});
