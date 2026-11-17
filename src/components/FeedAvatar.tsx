import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Feed } from '../types';

export function FeedAvatar({
  feed,
  size = 36,
  muted = false,
}: {
  feed?: Feed;
  size?: number;
  muted?: boolean;
}) {
  const color = muted ? '#B9B2A6' : feed?.color ?? '#8B5CF6';
  const label = (feed?.title ?? '?').trim().slice(0, 1).toUpperCase();
  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: size * 0.32,
          backgroundColor: `${color}1F`,
        },
      ]}
    >
      <Text style={{ color, fontSize: size * 0.42, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});