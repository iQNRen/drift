import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from './ArticleCard';
import { EmptyState } from './EmptyState';
import { FeedAvatar } from './FeedAvatar';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { space } from '../theme';
import type { Feed } from '../types';

const RENDER_CHUNK = 20;

/**
 * 订阅源文章流浮层：点击 FeedsScreen 里的某个订阅源时打开，
 * 在当前视图之上全屏展示该源的文章列表（不切换底部 tab、不丢标签栏）。
 * 关闭后回到订阅源列表，上下文不丢失。
 */
export function FeedTimelineSheet({
  feed,
  onClose,
  onOpenArticle,
}: {
  feed: Feed;
  onClose: () => void;
  onOpenArticle: (id: string) => void;
}) {
  const { palette, articles, toggleStar, refreshing, refreshAll } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [renderLimit, setRenderLimit] = useState(RENDER_CHUNK);

  const list = useMemo(() => {
    const out = articles.filter((a) => a.feedId === feed.id);
    out.sort((a, b) => b.publishedAt - a.publishedAt);
    return out;
  }, [articles, feed.id]);

  const unread = useMemo(() => list.filter((a) => !a.read).length, [list]);
  const visible = list.slice(0, renderLimit);

  const loadMore = () => setRenderLimit((prev) => Math.min(prev + RENDER_CHUNK, list.length));

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="chevron-back" size={24} color={palette.text} />
        </Pressable>
        <FeedAvatar feed={feed} size={30} />
        <View style={styles.headerText}>
          <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
            {feed.title}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>
            {unread > 0 ? `${unread} 未读` : `${list.length} 篇`}
          </Text>
        </View>
        <Pressable
          onPress={refreshAll}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.refresh')}
          style={({ pressed }) => [styles.refreshBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="refresh-outline" size={20} color={palette.accent} />
        </Pressable>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        contentContainerStyle={{
          paddingBottom: 40 + insets.bottom,
          paddingHorizontal: space.xl,
          gap: space.sm,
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
        renderItem={({ item }) => (
          <ArticleCard
            article={item}
            feed={feed}
            onPress={() => onOpenArticle(item.id)}
            onToggleStar={() => toggleStar(item.id)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            glyph="❏"
            title={t('timeline.emptyTitle')}
            description={t('timeline.emptyDesc')}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    // 高于 TabBar（zIndex 20），覆盖标签栏；低于文章详情（App 里 zIndex 40）
    zIndex: 30,
    elevation: 30,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
