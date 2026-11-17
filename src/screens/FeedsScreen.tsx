import React, { useMemo } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '../components/EmptyState';
import { FeedAvatar } from '../components/FeedAvatar';
import { ScreenHeader } from '../components/ScreenHeader';
import { relativeTime } from '../lib/format';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

export function FeedsScreen({ onAddFeed }: { onAddFeed: () => void }) {
  const { feeds, articles, palette, refreshing, refreshAll, removeFeed } = useStore();
  const insets = useSafeAreaInsets();

  const stats = useMemo(() => {
    const unread = articles.filter((a) => !a.read).length;
    const starred = articles.filter((a) => a.starred).length;
    return { feeds: feeds.length, unread, starred };
  }, [articles, feeds.length]);

  const confirmRemove = (id: string, title: string) => {
    Alert.alert('取消订阅', `确定要移除「${title}」及相关文章吗？`, [
      { text: '取消', style: 'cancel' },
      { text: '移除', style: 'destructive', onPress: () => removeFeed(id) },
    ]);
  };

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: insets.top + space.xs,
        paddingBottom: 120 + insets.bottom,
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshAll}
          tintColor={palette.accent}
          colors={[palette.accent]}
          progressBackgroundColor={palette.surface}
        />
      }
    >
      <ScreenHeader
        eyebrow="LIBRARY"
        title="订阅源"
        subtitle="长按订阅源可移除，下拉同步全部"
        right={
          <Pressable
            onPress={onAddFeed}
            style={({ pressed }) => [
              styles.circleButton,
              { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={{ color: palette.accentText, fontSize: 22, marginTop: -2 }}>＋</Text>
          </Pressable>
        }
      />

      <View style={styles.statsRow}>
        <StatCard label="订阅" value={stats.feeds} palette={palette} />
        <StatCard label="未读" value={stats.unread} palette={palette} inverted />
        <StatCard label="收藏" value={stats.starred} palette={palette} />
      </View>

      <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>全部订阅</Text>

      {feeds.length === 0 ? (
        <EmptyState
          glyph="❏"
          title="还没有订阅源"
          description="添加第一个 RSS 地址，开始你自己的信息流。"
          actionLabel="添加订阅源"
          onAction={onAddFeed}
        />
      ) : (
        <View style={styles.list}>
          {feeds.map((feed) => {
            const unread = articles.filter((a) => a.feedId === feed.id && !a.read).length;
            return (
              <Pressable
                key={feed.id}
                onLongPress={() => confirmRemove(feed.id, feed.title)}
                delayLongPress={380}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <FeedAvatar feed={feed} size={42} />
                <View style={styles.rowText}>
                  <Text numberOfLines={1} style={[styles.rowTitle, { color: palette.text }]}>
                    {feed.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: feed.error ? palette.danger : palette.textMuted,
                      fontSize: typeScale.caption,
                    }}
                  >
                    {feed.error
                      ? `同步失败 · ${feed.error}`
                      : feed.lastFetchedAt
                        ? `${relativeTime(feed.lastFetchedAt)}更新 · ${feed.description || feed.siteUrl}`
                        : feed.description || feed.siteUrl}
                  </Text>
                </View>
                {unread > 0 ? (
                  <View style={[styles.badge, { backgroundColor: palette.accentSoft }]}>
                    <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '800' }}>
                      {unread}
                    </Text>
                  </View>
                ) : (
                  <Text style={{ color: palette.textFaint, fontSize: 12 }}>✓</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      <Text style={[styles.tip, { color: palette.textFaint }]}>
        所有数据都保存在本机，不经过任何服务器。
      </Text>
    </ScrollView>
  );
}

function StatCard({
  label,
  value,
  palette,
  inverted,
}: {
  label: string;
  value: number;
  palette: ReturnType<typeof useStore>['palette'];
  inverted?: boolean;
}) {
  return (
    <View
      style={[
        styles.statCard,
        {
          backgroundColor: inverted ? palette.text : palette.surface,
          borderColor: inverted ? palette.text : palette.border,
        },
      ]}
    >
      <Text
        style={[
          styles.statValue,
          { color: inverted ? palette.bg : palette.text },
        ]}
      >
        {value}
      </Text>
      <Text
        style={[
          styles.statLabel,
          { color: inverted ? palette.bg : palette.textMuted, opacity: inverted ? 0.7 : 1 },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
  },
  statCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.md + 2,
    paddingHorizontal: space.md,
    gap: 2,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  sectionLabel: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.sm,
    fontSize: typeScale.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  list: {
    paddingHorizontal: space.xl,
    gap: space.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  badge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  tip: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    fontSize: 11.5,
    lineHeight: 17,
  },
});