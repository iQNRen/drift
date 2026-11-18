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
import { useStore } from '../store';

const ITEM_WIDTH = 56;
const ITEM_WIDTH_EXPANDED = 96;
const BAR_HEIGHT = 50;
const BAR_HEIGHT_EXPANDED = 62;
const SHELL_PADDING = 6;
const EXPAND_BTN_WIDTH = 24;
const LABEL_H = 14;

export type TabKey = 'timeline' | 'feeds' | 'saved' | 'settings';

type IoniconName = keyof typeof Ionicons.glyphMap;

const TABS: { key: TabKey; label: string; icon: IoniconName; activeIcon: IoniconName }[] = [
  { key: 'timeline', label: '时间线', icon: 'reader-outline', activeIcon: 'reader' },
  { key: 'feeds', label: '订阅源', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'saved', label: '收藏', icon: 'bookmark-outline', activeIcon: 'bookmark' },
  { key: 'settings', label: '设置', icon: 'options-outline', activeIcon: 'options' },
];

export function TabBar({
  active,
  onChange,
  badges,
}: {
  active: TabKey;
  onChange: (key: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
}) {
  const { palette, isDark } = useStore();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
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

  // 展开态按窗口宽度钳制，窄屏（如 320px 的 iPhone SE）也不会溢出屏幕
  const expandedItemWidth = Math.max(
    ITEM_WIDTH,
    Math.min(
      ITEM_WIDTH_EXPANDED,
      Math.floor((winWidth - 24 - SHELL_PADDING * 2 - EXPAND_BTN_WIDTH) / TABS.length)
    )
  );

  // 展开/收起平滑动画：0=收起，1=展开（useState 惰性初始化保证实例稳定，且不触发 react-hooks/refs）
  const [expand] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(expand, {
      toValue: expanded ? 1 : 0,
      duration: reduceMotion ? 0 : 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [expanded, expand, reduceMotion]);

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

  // 所有尺寸随 expand 平滑插值，避免展开/收起瞬间跳变
  const itemWidth = expand.interpolate({
    inputRange: [0, 1],
    outputRange: [ITEM_WIDTH, expandedItemWidth],
  });
  const barHeight = expand.interpolate({
    inputRange: [0, 1],
    outputRange: [BAR_HEIGHT, BAR_HEIGHT_EXPANDED],
  });
  const pillWidth = Animated.subtract(itemWidth, SHELL_PADDING * 2);
  const pillHeight = Animated.subtract(barHeight, SHELL_PADDING * 2);
  // 指示器步长 = 实际 itemWidth（随展开动画），保证任意 tab 都居中；避免“每步 itemWidth-2*padding”造成的累积左偏
  const pillX = Animated.multiply(indicator, itemWidth);
  const labelOpacity = expand;
  const labelHeight = expand.interpolate({
    inputRange: [0, 1],
    outputRange: [0, LABEL_H],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 8 }]}
    >
      <Animated.View
        ref={glassRef}
        style={[
          styles.shell,
          {
            height: barHeight,
            paddingHorizontal: SHELL_PADDING,
            borderRadius: Animated.divide(barHeight, 2),
            backgroundColor: glassBg,
            borderColor,
          },
        ]}
      >
        {/* 选中指示器：宽度比 tab 小 2*padding，left 取 2*padding，与 tab 居中对齐 */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            {
              width: pillWidth,
              height: pillHeight,
              borderRadius: Animated.divide(pillHeight, 2),
              backgroundColor: palette.accentSoft,
              borderColor: palette.accent,
              left: SHELL_PADDING * 2,
              transform: [{ translateX: pillX }],
            },
          ]}
        />

        <View style={styles.items}>
          {TABS.map((tab) => {
            const isActive = tab.key === active;
            const badge = badges?.[tab.key] ?? 0;
            return (
              /* Pressable 不是 Animated 组件，插值宽度必须挂在 Animated.View 上 */
              <Animated.View key={tab.key} style={[styles.item, { width: itemWidth }]}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityLabel={
                    badge > 0 && !isActive
                      ? `${tab.label}（${badge > 99 ? '99+' : badge}）`
                      : tab.label
                  }
                  accessibilityState={{ selected: isActive }}
                  onPress={() => onChange(tab.key)}
                  style={({ pressed }) => [styles.itemInner, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <View style={styles.iconWrap}>
                    <Ionicons
                      name={isActive ? tab.activeIcon : tab.icon}
                      size={expanded ? 19 : 20}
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
                  {/* label 高度+透明度随展开动画，收起时不占布局、不闪跳 */}
                  <Animated.View
                    style={[styles.labelWrap, { height: labelHeight, opacity: labelOpacity }]}
                  >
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
                      {tab.label}
                    </Text>
                  </Animated.View>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        {/* 展开 / 收起 */}
        <Pressable
          onPress={() => setExpanded((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? '收起标签栏' : '展开标签栏'}
          accessibilityState={{ expanded }}
          hitSlop={10}
          style={({ pressed }) => [styles.expandBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons
            name={expanded ? 'chevron-down' : 'chevron-up'}
            size={14}
            color={palette.textMuted}
          />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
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
    height: '100%',
  },
  itemInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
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
  labelWrap: {
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  label: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
  expandBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
