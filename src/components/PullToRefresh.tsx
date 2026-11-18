import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type NativeTouchEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';

/**
 * react-native-web 不实现 RefreshControl，原生下拉刷新在 web 端是空操作。
 * 这组工具在 web 端模拟下拉刷新：滚动到顶部继续下拉时，内容上方出现指示器，
 * 超过阈值松手触发 onRefresh。触摸与鼠标手势都支持（桌面预览用鼠标也能拉）。
 * 原生端返回空实现，仍走系统 RefreshControl。
 */

const TRIGGER_AT = 56;
const MAX_PULL = 96;
const DAMPING = 0.45;

/** 手势内部只需要坐标与 preventDefault，用最小结构类型兼容触摸/鼠标两套事件 */
type PullPointerEvent = {
  nativeEvent: { pageY?: number; clientY?: number };
  preventDefault?: () => void;
};

export function usePullToRefresh(onRefresh: () => void, refreshing: boolean) {
  const enabled = Platform.OS === 'web';
  const [pull, setPull] = useState(0);
  const pullRef = useRef(0);
  const atTopRef = useRef(true);
  const startYRef = useRef<number | null>(null);

  const setPullBoth = (value: number) => {
    pullRef.current = value;
    setPull(value);
  };

  // 刷新开始后收起手势指示器，交给 refreshing 状态的加载圈
  useEffect(() => {
    if (refreshing && pullRef.current !== 0) setPullBoth(0);
  }, [refreshing]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    atTopRef.current = event.nativeEvent.contentOffset.y <= 1;
  };

  const pointerY = (event: { nativeEvent: { pageY?: number; clientY?: number } }) =>
    event.nativeEvent.pageY ?? event.nativeEvent.clientY ?? 0;

  const beginGesture = (event: PullPointerEvent) => {
    if (!enabled || refreshing) return false;
    // 只在顶部响应下拉；顶部按下时阻止文本拖选，避免破坏手势
    if (!atTopRef.current) {
      startYRef.current = null;
      return false;
    }
    event.preventDefault?.();
    startYRef.current = pointerY(event);
    return true;
  };

  const moveGesture = (event: PullPointerEvent) => {
    if (!enabled || refreshing || startYRef.current === null) return;
    const dy = pointerY(event) - startYRef.current;
    if (!Number.isFinite(dy)) return;
    if (dy <= 0) {
      if (pullRef.current !== 0) setPullBoth(0);
      return;
    }
    setPullBoth(Math.min(dy * DAMPING, MAX_PULL));
  };

  const endGesture = () => {
    if (!enabled || refreshing) return;
    startYRef.current = null;
    if (pullRef.current >= TRIGGER_AT) {
      // 保留当前 pull，refreshing 置真后由 effect 收起并切换为加载圈
      onRefresh();
    } else {
      setPullBoth(0);
    }
  };

  const onTouchStart = (event: NativeSyntheticEvent<NativeTouchEvent>) => beginGesture(event);
  const onTouchMove = (event: NativeSyntheticEvent<NativeTouchEvent>) => moveGesture(event);
  const onTouchEnd = () => endGesture();

  // 鼠标路径：桌面预览里按下拖动即可下拉刷新（RNW 不会把鼠标事件转成 touch 回调）
  const onMouseDown = (event: NativeSyntheticEvent<PullPointerEvent['nativeEvent']>) =>
    beginGesture(event);
  const onMouseMove = (event: NativeSyntheticEvent<PullPointerEvent['nativeEvent']>) =>
    moveGesture(event);
  const onMouseUp = () => endGesture();
  const onMouseLeave = () => {
    startYRef.current = null;
    if (!refreshing && pullRef.current !== 0) setPullBoth(0);
  };

  return {
    enabled,
    pull,
    scrollProps: {
      onScroll,
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onMouseDown,
      onMouseMove,
      onMouseUp,
      onMouseLeave,
    },
  };
}

export function PullToRefreshIndicator({
  pull,
  refreshing,
}: {
  pull: number;
  refreshing: boolean;
}) {
  const { palette } = useStore();
  if (Platform.OS !== 'web') return null;
  const height = refreshing ? 44 : pull;
  if (height <= 0) return null;
  return (
    <View
      pointerEvents="none"
      style={[styles.holder, { height }]}
      accessibilityRole="progressbar"
    >
      {refreshing ? (
        <ActivityIndicator color={palette.accent} style={styles.glyph} />
      ) : (
        <Ionicons
          name="arrow-down"
          size={20}
          color={palette.accent}
          style={[
            styles.glyph,
            { transform: [{ rotate: `${Math.min(pull / TRIGGER_AT, 1) * 300}deg` }] },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  holder: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  glyph: {
    marginBottom: 10,
  },
});
