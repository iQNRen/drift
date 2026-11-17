import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../store';
import { radius, space } from '../theme';

export function EmptyState({
  glyph,
  title,
  description,
  actionLabel,
  onAction,
}: {
  glyph: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { palette } = useStore();
  return (
    <View style={styles.wrap}>
      <View style={[styles.orb, { backgroundColor: palette.accentSoft }]}>
        <Text style={{ fontSize: 30, color: palette.accent }}>{glyph}</Text>
      </View>
      <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.desc, { color: palette.textMuted }]}>{description}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13 }}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingVertical: 56,
    gap: space.md,
  },
  orb: {
    width: 76,
    height: 76,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  desc: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  action: {
    marginTop: space.sm,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: radius.pill,
  },
});