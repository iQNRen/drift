import React, { useMemo } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { relativeTime } from '../lib/format';
import { collectTodayGroups, todayKey } from '../lib/daily';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

export function DailyScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, articles, feeds } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  // 今日更新的源（按最后更新时间倒序）+ 今日无更新的源（所有源总览，一眼看全）
  const activeGroups = collectTodayGroups(articles, feeds);
  const activeIds = useMemo(() => new Set(activeGroups.map((g) => g.feed.id)), [activeGroups]);
  const idleFeeds = useMemo(
    () => feeds.filter((f) => !activeIds.has(f.id)),
    [feeds, activeIds]
  );
  const total = activeGroups.reduce((sum, g) => sum + g.items.length, 0);
  const dateLabel = todayKey();

  const openArticle = (url: string) => {
    Linking.openURL(url).catch(() => undefined);
  };

  if (!visible) return null;

  return (
    <View
      style={[
        styles.overlay,
        { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('daily.title')}</Text>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={palette.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        {/* 概览：日期 + 更新的源/篇数 */}
        <View
          style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <View style={styles.overviewRow}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>{dateLabel}</Text>
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>
              {t('daily.allSources', { n: feeds.length })} ·{' '}
              {t('daily.todayUpdated', { n: total })}
            </Text>
          </View>
        </View>

        {feeds.length === 0 ? (
          <View style={{ gap: space.lg }}>
            <Text
              style={{
                color: palette.textMuted,
                fontSize: 13.5,
                lineHeight: 20,
                textAlign: 'center',
                marginTop: 40,
              }}
            >
              {t('daily.empty')}
            </Text>
          </View>
        ) : (
          <View
            style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {activeGroups.length > 0 ? t('daily.articlesTitle') : t('daily.sourcesTitle')}
            </Text>
            {activeGroups.map((g, gi) => (
              <View key={g.feed.id} style={{ gap: 2 }}>
                {gi > 0 ? (
                  <View
                    style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }}
                  />
                ) : null}
                <View style={styles.feedHead}>
                  <View
                    style={[styles.feedDot, { backgroundColor: palette.accent }]}
                  />
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: 12.5,
                      fontWeight: '700' as const,
                      marginTop: 6,
                      marginBottom: 2,
                      flex: 1,
                    }}
                  >
                    {g.feed.title}
                  </Text>
                  <Text style={{ color: palette.textFaint, fontSize: 11 }}>
                    {g.items.length}
                  </Text>
                </View>
                {g.items.map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => openArticle(a.link)}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <View style={styles.articleRow}>
                      <Ionicons
                        name="document-text-outline"
                        size={14}
                        color={palette.accent}
                        style={{ marginTop: 2 }}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={{
                            color: palette.text,
                            fontSize: 13,
                            lineHeight: 19,
                            fontWeight: '600' as const,
                          }}
                          numberOfLines={2}
                        >
                          {a.title}
                        </Text>
                        {a.summary ? (
                          <Text
                            style={{
                              color: palette.textMuted,
                              fontSize: 11.5,
                              lineHeight: 16,
                            }}
                            numberOfLines={2}
                          >
                            {a.summary}
                          </Text>
                        ) : null}
                        <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
                          {relativeTime(a.publishedAt)}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
            ))}
            {idleFeeds.length > 0 ? (
              <View style={{ gap: 2, marginTop: 6 }}>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: palette.border,
                    marginBottom: 4,
                  }}
                />
                {idleFeeds.map((f) => (
                  <View key={f.id} style={styles.idleRow}>
                    <View style={[styles.feedDot, { backgroundColor: palette.border }]} />
                    <Text
                      style={{ color: palette.textMuted, fontSize: 12.5, flex: 1 }}
                      numberOfLines={1}
                    >
                      {f.title}
                    </Text>
                    <Text style={{ color: palette.textFaint, fontSize: 11 }}>
                      {t('daily.noUpdate')}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  headerTitle: {
    fontSize: typeScale.title,
    fontWeight: '800',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  feedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    marginBottom: 2,
  },
  feedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
  },
  articleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingVertical: 5,
  },
  idleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
});
