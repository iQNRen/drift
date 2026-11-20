import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { collectTodayGroups } from '../lib/daily';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

export function DailyScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, dailyReports, articles, feeds, generateDailyNow, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [generating, setGenerating] = useState(false);

  const report = dailyReports[0] ?? null;
  // 实时按来源分组展示今天更新的文章（非 AI 生成的「列表」感，而是分组的日报条目）
  const groups = collectTodayGroups(articles, feeds);

  const onGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const r = await generateDailyNow();
      if (r) {
        showToast(t('daily.generated'));
      } else {
        showToast(t('daily.noArticles'));
      }
    } catch {
      showToast(t('daily.generateFail'));
    } finally {
      setGenerating(false);
    }
  };

  const openArticle = (url: string) => {
    Linking.openURL(url).catch(() => showToast(t('daily.openFail')));
  };

  if (!visible) return null;

  const generateButton = (
    <Pressable
      onPress={onGenerate}
      disabled={generating}
      style={({ pressed }) => [
        styles.generateBtn,
        { backgroundColor: palette.accent, opacity: generating ? 0.6 : pressed ? 0.7 : 1 },
      ]}
    >
      {generating ? (
        <ActivityIndicator size="small" color={palette.accentText} />
      ) : (
        <Ionicons name="sparkles" size={15} color={palette.accentText} />
      )}
      <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13.5 }}>
        {t('daily.generate')}
      </Text>
    </Pressable>
  );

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
        {!report ? (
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
            <View style={styles.footer}>{generateButton}</View>
          </View>
        ) : (
          <>
            {/* 概览 + AI 速览 */}
            <View
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <View style={styles.overviewRow}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>{report.date}</Text>
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {report.feedCount} {t('daily.unitSource')} · {report.articleCount}{' '}
                  {t('daily.unitArticle')}
                </Text>
              </View>
              {report.note ? (
                <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                  {t('daily.aiFallback')}
                </Text>
              ) : null}
              <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 21 }}>
                {report.content}
              </Text>
            </View>

            {/* 按来源分组的今日文章条目 */}
            {groups.length > 0 ? (
              <View
                style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  {t('daily.articlesTitle')}
                </Text>
                {groups.map((g, gi) => (
                  <View key={g.feed.id} style={{ gap: 2 }}>
                    {gi > 0 ? (
                      <View
                        style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }}
                      />
                    ) : null}
                    <Text
                      style={{
                        color: palette.textMuted,
                        fontSize: 11.5,
                        fontWeight: '700' as const,
                        marginTop: 6,
                        marginBottom: 2,
                      }}
                    >
                      {g.feed.title}
                    </Text>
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
                          <Text style={{ color: palette.text, fontSize: 13, lineHeight: 19, flex: 1 }}>
                            {a.title}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                ))}
              </View>
            ) : null}

            {/* 底部生成按钮（不放在最上面） */}
            <View style={styles.footer}>{generateButton}</View>
          </>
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
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 11,
    minWidth: 160,
    borderRadius: radius.pill,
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
  articleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingVertical: 5,
  },
  footer: {
    alignItems: 'center',
    marginTop: space.sm,
  },
});
