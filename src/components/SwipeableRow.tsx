import React, { useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { radius } from '../theme';

export type SwipeAction = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  textColor?: string;
  onPress: () => void;
};

const ACTION_WIDTH = 72;
const OPEN_X = -ACTION_WIDTH * 2 - 8;
const THRESHOLD = 30;

export function SwipeableRow({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions: SwipeAction[];
}) {
  const { palette } = useStore();
  const translateX = useRef(new Animated.Value(0)).current;
  const openRef = useRef(false);

  const settle = (open: boolean) => {
    openRef.current = open;
    Animated.spring(translateX, {
      toValue: open ? OPEN_X : 0,
      useNativeDriver: true,
      bounciness: 4,
      speed: 22,
    }).start();
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          translateX.stopAnimation();
        },
        onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
          const start = openRef.current ? OPEN_X : 0;
          const next = Math.min(0, Math.max(OPEN_X - 10, start + gesture.dx));
          translateX.setValue(next);
        },
        onPanResponderRelease: (_evt, gesture) => {
          const start = openRef.current ? OPEN_X : 0;
          const next = start + gesture.dx;
          if (next < -THRESHOLD) {
            settle(true);
          } else {
            settle(false);
          }
        },
        onPanResponderTerminate: () => settle(openRef.current),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translateX]
  );

  const runAction = (action: SwipeAction) => {
    action.onPress();
    settle(false);
  };

  const actionWidth = actions.length * ACTION_WIDTH;

  return (
    <View style={styles.wrap}>
      <View style={[styles.actionsRow, { width: actionWidth }]} pointerEvents="box-none">
        {actions.map((action) => (
          <Pressable key={action.key} onPress={() => runAction(action)} style={{ flex: 1 }}>
            <View style={[styles.action, { width: ACTION_WIDTH, backgroundColor: action.color }]}>
              <Ionicons name={action.icon} size={17} color={action.textColor ?? '#FFFFFF'} />
              <Text style={[styles.actionLabel, { color: action.textColor ?? '#FFFFFF' }]}>
                {action.label}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Animated.View
        style={[
          styles.content,
          {
            backgroundColor: palette.surface,
            transform: [{ translateX }],
          },
          Platform.OS === 'web'
            ? ({ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' } as object)
            : null,
        ]}
        {...pan.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radius.lg,
  },
  content: {
    borderRadius: radius.lg,
  },
  actionsRow: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  action: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: '100%',
  },
  actionLabel: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});
