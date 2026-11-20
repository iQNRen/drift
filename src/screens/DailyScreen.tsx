import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

export function DailyScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, dailyReports, generateDailyNow, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [generating, setGenerating] = useState(false);

  const onGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const report = await generateDailyNow();
      if (report) {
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

  if (!visible) return null;

  return (
    <View
      style={[
        styles.overlay,
        { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>{t('daily.title')}</Text>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={palette.text} />
        </Pressable>
      </View>

      <View style={styles.actions}>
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
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        {dailyReports.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13.5, lineHeight: 20, textAlign: 'center', marginTop: 40 }}>
            {t('daily.empty')}
          </Text>
        ) : (
          dailyReports.map((report) => (
            <View
              key={report.id}
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <Text style={[styles.cardTitle, { color: palette.text }]}>{report.title}</Text>
              {report.note ? (
                <Text style={{ color: palette.textMuted, fontSize: 11.5, marginBottom: 6 }}>
                  {t('daily.aiFallback')}
                </Text>
              ) : null}
              <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 21 }}>{report.content}</Text>
            </View>
          ))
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
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    paddingHorizontal: space.xl,
    marginBottom: space.md,
  },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radius.md,
    minHeight: 46,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: 4,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
});
