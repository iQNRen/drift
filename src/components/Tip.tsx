import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * Web hover tooltip 气泡。
 *
 * 背景：react-native-web 的 View 会按白名单（forwardedProps）过滤 props，
 * 原生 `title` 属性不在白名单内，因此 `webTitle()` 返回的 `{ title }` 无法
 * 透传到 DOM，浏览器 hover 提示失效。这里改为自绘气泡。
 *
 * 移动端直接渲染 children（不产生任何额外节点/事件）。
 * placement: 'bottom' 默认（向下弹出，适合顶部按钮）；'top' 向上（适合底部 TabBar）。
 */
export function Tip({
  label,
  placement = 'bottom',
  children,
}: {
  label?: string;
  placement?: 'top' | 'bottom';
  children: React.ReactNode;
}) {
  const [hover, setHover] = useState(false);
  if (Platform.OS !== 'web') return <>{children}</>;
  const tip = label?.trim();
  if (!tip) return <>{children}</>;
  return (
    <Pressable
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={styles.wrap}
    >
      {children}
      {hover ? (
        <View
          pointerEvents="none"
          style={[styles.anchor, placement === 'top' ? styles.anchorTop : styles.anchorBottom]}
        >
          <View style={styles.bubble}>
            <Text style={styles.text}>{tip}</Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  anchorBottom: {
    top: '100%',
    marginTop: 6,
  },
  anchorTop: {
    bottom: '100%',
    marginBottom: 6,
  },
  bubble: {
    maxWidth: 220,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(20,20,22,0.92)',
  },
  text: {
    color: '#fff',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
