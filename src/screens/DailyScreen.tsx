import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { relativeTime } from '../lib/format';
import { articleLine, collectTodayGroups, todayKey } from '../lib/daily';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

type ContentLine =
  | { kind: 'feedHead'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'body'; text: string };

/** 把日报文本解析成可渲染的行：【源】= 分组标题、- = 知识点、其余为普通文本 */
function parseContent(content: string): ContentLine[] {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (line.startsWith('【') && line.endsWith('】')) {
        return { kind: 'feedHead' as const, text: line.slice(1, -1) };
      }
      if (line.startsWith('- ') || /^\d+[)）.、]\s*/.test(line)) {
        return { kind: 'bullet' as const, text: line.replace(/^-\s*/, '').replace(/^\d+[)）.、]\s*/, '') };
      }
      return { kind: 'body' as const, text: line };
    });
}

export function DailyScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const {
    palette,
    articles,
    feeds,
    dailyReports,
    generateDailyNow,
    maybeGenerateDaily,
    refreshAll,
    showToast,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [regenerating, setRegenerating] = useState(false);

  const today = todayKey();
  const groups = useMemo(() => collectTodayGroups(articles, feeds), [articles, feeds]);
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  const report = useMemo(
    () => (dailyReports ?? []).find((r) => r.date === today),
    [dailyReports, today]
  );

  const openArticle = (url: string) => {
    Linking.openURL(url).catch(() => undefined);
  };

  const shareReport = useCallback(async () => {
    if (!report) return;
    try {
      await Share.share({ title: report.title, message: `${report.title}\n\n${report.content}` });
    } catch {
      try {
        await navigator.clipboard?.writeText(`${report.title}\n\n${report.content}`);
        showToast(t('daily.copied'));
      } catch {
        showToast(t('daily.shareFail'));
      }
    }
  }, [report, showToast, t]);

  const regenerate = useCallback(async () => {
    setRegenerating(true);
    try {
      const result = await generateDailyNow();
      showToast(result ? t('daily.generated') : t('daily.noArticles'));
    } catch {
      showToast(t('daily.generateFail'));
    } finally {
      setRegenerating(false);
    }
  }, [generateDailyNow, showToast, t]);

  const refreshAndGenerate = useCallback(async () => {
    setRegenerating(true);
    try {
      await refreshAll();
      const result = await maybeGenerateDaily();
      showToast(result ? t('daily.generated') : t('daily.noArticles'));
    } catch {
      showToast(t('daily.generateFail'));
    } finally {
      setRegenerating(false);
    }
  }, [refreshAll, maybeGenerateDaily, showToast, t]);

  const contentLines = useMemo(
    () => (report ? parseContent(report.content) : []),
    [report]
  );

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
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        {/* 概览：日期 + 今日更新 + 重新生成 */}
        <View
          style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <View style={styles.overviewRow}>
            <View>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{today}</Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 3 }}>
                {t('daily.allSources', { n: feeds.length })} ·{' '}
                {t('daily.todayUpdated', { n: total })}
              </Text>
            </View>
            <View style={styles.overviewActions}>
            <Pressable
              onPress={shareReport}
              accessibilityRole="button"
              accessibilityLabel={t('daily.share')}
              style={({ pressed }) => [
                styles.regenerateBtn,
                {
                  backgroundColor: palette.surfaceAlt,
                  opacity: regenerating ? 0.6 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="share-outline" size={13} color={palette.accent} />
              <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '700' }}>
                {t('daily.share')}
              </Text>
            </Pressable>
            <Pressable
              onPress={regenerate}
              disabled={regenerating}
              accessibilityRole="button"
              accessibilityLabel={t('daily.regenerate')}
              style={({ pressed }) => [
                styles.regenerateBtn,
                {
                  backgroundColor: palette.surfaceAlt,
                  opacity: regenerating ? 0.6 : pressed ? 0.7 : 1,
                },
              ]}
            >
              {regenerating ? (
                <ActivityIndicator size="small" color={palette.accent} />
              ) : (
                <>
                  <Ionicons name="refresh" size={13} color={palette.accent} />
                  <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '700' }}>
                    {t('daily.regenerate')}
                  </Text>
                </>
              )}
            </Pressable>
            </View>
          </View>
        </View>

        {/* 有今日内容：日报正文（结构化渲染） */}
        {groups.length === 0 && !report ? (
          <View
            style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <View style={styles.emptyWrap}>
              <Ionicons name="sunny-outline" size={26} color={palette.textFaint} />
              <Text style={{ color: palette.textMuted, fontSize: 13, lineHeight: 20, textAlign: 'center' }}>
                {t('daily.emptyToday')}
              </Text>
              <Pressable
                onPress={refreshAndGenerate}
                disabled={regenerating}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: palette.accent, opacity: regenerating ? 0.6 : pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={{ color: palette.accentText, fontSize: 12.5, fontWeight: '700' }}>
                  {t('daily.generate')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            {report ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                {contentLines.map((line, index) => {
                  if (line.kind === 'feedHead') {
                    return (
                      <View
                        key={index}
                        style={[
                          styles.feedHead,
                          index > 0
                            ? {
                                borderTopWidth: StyleSheet.hairlineWidth,
                                borderTopColor: palette.border,
                                paddingTop: space.md,
                              }
                            : null,
                        ]}
                      >
                        <View style={[styles.feedDot, { backgroundColor: palette.accent }]} />
                        <Text
                          style={{ color: palette.text, fontSize: 13, fontWeight: '800', flex: 1 }}
                        >
                          {line.text}
                        </Text>
                      </View>
                    );
                  }
                  if (line.kind === 'bullet') {
                    return (
                      <View key={index} style={styles.bulletRow}>
                        <View style={[styles.bulletDot, { backgroundColor: palette.accent }]} />
                        <Text style={{ color: palette.text, fontSize: 12.5, lineHeight: 19, flex: 1 }}>
                          {line.text}
                        </Text>
                      </View>
                    );
                  }
                  const isDigestTitle = /速览|概览/.test(line.text);
                  return (
                    <Text
                      key={index}
                      style={{
                        color: palette.text,
                        fontSize: 13,
                        fontWeight: isDigestTitle ? '800' : '400',
                        lineHeight: 21,
                      }}
                    >
                      {line.text}
                    </Text>
                  );
                })}
                {report.note ? (
                  <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>{report.note}</Text>
                ) : null}
              </View>
            ) : (
              <View
                style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 20 }}>
                  {t('daily.pending')}
                </Text>
              </View>
            )}

            {/* 今日文章清单：点按打开原文 */}
            <View
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                {t('daily.articlesTitle')}
              </Text>
              {groups.map((g) => (
                <View key={g.feed.id} style={{ gap: 2, marginTop: 6 }}>
                  <View style={styles.feedHead}>
                    <View style={[styles.feedDot, { backgroundColor: g.feed.color ?? palette.accent }]} />
                    <Text
                      style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700', flex: 1 }}
                      numberOfLines={1}
                    >
                      {g.feed.title}
                    </Text>
                    <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>{g.items.length}</Text>
                  </View>
                  {g.items.map((a) => (
                    <Pressable
                      key={a.id}
                      onPress={() => openArticle(a.link)}
                      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                    >
                      <View style={styles.articleRow}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text
                            style={{
                              color: palette.text,
                              fontSize: 13,
                              lineHeight: 19,
                              fontWeight: '600',
                            }}
                            numberOfLines={2}
                          >
                            {a.title}
                          </Text>
                          <Text
                            style={{ color: palette.textMuted, fontSize: 11.5, lineHeight: 16 }}
                            numberOfLines={2}
                          >
                            {articleLine(a).replace(/^- /, '')}
                          </Text>
                          <Text style={{ color: palette.textFaint, fontSize: 10.5 }}>
                            {relativeTime(a.arrivedAt ?? a.publishedAt)}
                          </Text>
                        </View>
                        <Ionicons
                          name="open-outline"
                          size={14}
                          color={palette.textFaint}
                          style={{ marginTop: 4 }}
                        />
                      </View>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  overviewActions: {
    flexDirection: 'row',
    gap: 8,
  },
  regenerateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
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
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingVertical: 3,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 7,
  },
  articleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingVertical: 5,
  },
  emptyWrap: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.lg,
  },
  primaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
});
