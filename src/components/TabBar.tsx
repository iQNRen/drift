import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, space } from '../theme';
import { useStore } from '../store';

export type TabKey = 'timeline' | 'feeds' | 'saved' | 'settings';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'timeline', label: '时间线' },
  { key: 'feeds', label: '订阅源' },
  { key: 'saved', label: '收藏' },
  { key: 'settings', label: '设置' },
];

function Glyph({ tab, color, active }: { tab: TabKey; color: string; active: boolean }) {
  if (tab === 'timeline') {
    return (
      <View style={styles.glyphBox}>
        <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: color }} />
        <View
          style={{
            width: active ? 11 : 13,
            height: 2,
            borderRadius: 1,
            backgroundColor: color,
          }}
        />
        <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: color, opacity: 0.5 }} />
      </View>
    );
  }
  if (tab === 'feeds') {
    return (
      <View style={[styles.glyphBox, styles.grid]}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 6.5,
              height: 6.5,
              borderRadius: 2,
              backgroundColor: color,
              opacity: i === 0 || i === 3 ? 1 : 0.55,
            }}
          />
        ))}
      </View>
    );
  }
  if (tab === 'saved') {
    return (
      <Text style={{ color, fontSize: 15, lineHeight: 16, marginTop: 1 }}>★</Text>
    );
  }
  return (
    <View style={styles.glyphBox}>
      <View style={styles.sliderRow}>
        <View style={{ width: 12, height: 1.5, borderRadius: 1, backgroundColor: color }} />
        <View style={[styles.knob, { backgroundColor: color, marginLeft: 2 }]} />
      </View>
      <View style={styles.sliderRow}>
        <View style={[styles.knob, { backgroundColor: color, marginRight: 2 }]} />
        <View style={{ width: 12, height: 1.5, borderRadius: 1, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function TabBar({
  active,
  onChange,
  badges,
}: {
  active: TabKey;
  onChange: (key: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
}) {
  const { palette } = useStore();
  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          shadowColor: palette.shadow,
        },
      ]}
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        const badge = badges?.[tab.key] ?? 0;
        const color = isActive ? palette.accent : palette.textFaint;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [
              styles.item,
              {
                backgroundColor: isActive ? palette.accentSoft : 'transparent',
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={styles.glyphWrap}>
              <Glyph tab={tab.key} color={color} active={isActive} />
              {badge > 0 && !isActive ? (
                <View style={[styles.badge, { backgroundColor: palette.accent }]}>
                  <Text style={[styles.badgeText, { color: palette.accentText }]}>
                    {badge > 99 ? '99' : badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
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
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    flexDirection: 'row',
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 6,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
  glyphWrap: {
    position: 'relative',
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphBox: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 17,
    gap: 3,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  knob: {
    width: 4.5,
    height: 4.5,
    borderRadius: 3,
  },
  badge: {
    position: 'absolute',
    right: -10,
    top: -6,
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
    fontSize: 10.5,
    letterSpacing: 0.2,
  },
});