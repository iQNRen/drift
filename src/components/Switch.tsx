import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Palette } from '../theme';

/**
 * 精致开关：开启=accent 底白钮，关闭=浅灰槽白钮。
 * 关闭态不再用深灰圆钮（视觉重、像按钮），改为白钮+微阴影，贴近原生 iOS 质感。
 */
export function Switch({
  value,
  onValueChange,
  palette,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  palette: Palette;
}) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[
        styles.track,
        {
          backgroundColor: value ? palette.accent : palette.surfaceAlt,
          borderColor: value ? palette.accent : palette.border,
          justifyContent: value ? 'flex-end' : 'flex-start',
        },
      ]}
    >
      <View style={styles.knob} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 50,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
