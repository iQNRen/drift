import React, { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArticleCard } from '../components/ArticleCard';
import { EmptyState } from '../components/EmptyState';
import { ScreenHeader } from '../components/ScreenHeader';
import { useStore } from '../store';
import { space } from '../theme';

export function SavedScreen({
  onOpenArticle,
  onGoTimeline,
}: {
  onOpenArticle: (id: string) => void;
  onGoTimeline: () => void;
}) {
  const { articles, feeds, palette, toggleStar } = useStore();
  const insets = useSafeAreaInsets();

  const saved = useMemo(
    () => articles.filter((a) => a.starred).sort((a, b) => b.publishedAt - a.publishedAt),
    [articles]
  );
  const feedById = useMemo(() => new Map(feeds.map((f) => [f.id, f])), [feeds]);

  return (
    <FlatList
      data={saved}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{
        paddingTop: insets.top + space.xs,
        paddingBottom: 120 + insets.bottom,
      }}
      ListHeaderComponent={
        <View>
          <ScreenHeader
            eyebrow="STARRED"
            title="收藏"
            subtitle={
              saved.length > 0 ? `${saved.length} 篇文章 · 只保存在本机` : '你的私人阅读清单'
            }
          />
          <View style={{ height: space.md }} />
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.cardWrap}>
          <ArticleCard
            article={item}
            feed={feedById.get(item.feedId)}
            onPress={() => onOpenArticle(item.id)}
            onToggleStar={() => toggleStar(item.id)}
          />
        </View>
      )}
      ItemSeparatorComponent={() => <View style={{ height: space.sm + 2 }} />}
      ListEmptyComponent={
        <EmptyState
          glyph="★"
          title="收藏夹是空的"
          description="读到想留着的文章，点一下右上角的星标就会出现在这里。"
          actionLabel="去时间线看看"
          onAction={onGoTimeline}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    paddingHorizontal: space.xl,
  },
});