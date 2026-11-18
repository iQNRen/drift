import { useCallback, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useStore } from '../store';

/**
 * 下滑隐藏标签栏、上滑显示。带 6px 迟滞与 80px 起始阈值，避免轻微抖动来回切。
 * 配合 App 传下来的 onTabBarVisibility 使用；设置关闭“自动隐藏”后不再上报。
 */
export function useTabBarHide(onTabBarVisibility?: (hidden: boolean) => void) {
  const { autoHideTabBar } = useStore();
  const prevYRef = useRef(0);
  return useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const prev = prevYRef.current;
      prevYRef.current = y;
      if (!autoHideTabBar || !onTabBarVisibility) return;
      if (y > prev + 6 && y > 80) onTabBarVisibility(true);
      else if (y < prev - 6) onTabBarVisibility(false);
    },
    [autoHideTabBar, onTabBarVisibility]
  );
}
