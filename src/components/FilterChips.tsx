import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, space } from '../theme';
import { useStore } from '../store';

export type ChipItem<T extends string> = {
  key: T;
  label: string;
  count?: number;
};

export function FilterChips<T extends string>({
  items,
  value,
  onChange,
}: {
  items: ChipItem<T>[];
  value: T;
  onChange: (key: T) => void;
}) {
  const { palette } = useStore();
  return (
    <View style={styles.row}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: active ? palette.text : palette.surface,
                borderColor: active ? palette.text : palette.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: active ? palette.bg : palette.textMuted },
              ]}
            >
              {item.label}
            </Text>
            {typeof item.count === 'number' && item.count > 0 ? (
              <Text style={[styles.count, { color: active ? palette.bg : palette.textFaint }]}>
                {item.count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  count: {
    fontSize: 11,
    fontWeight: '700',
  },
});