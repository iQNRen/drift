import React, { useEffect } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { toShareText } from '../lib/notify';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { AppNotificationKind } from '../types';

const KIND_ICON: Record<AppNotificationKind, keyof typeof Ionicons.glyphMap> = {
  new_articles: 'reader-outline',
  daily: 'sparkles-outline',
  system: 'information-circle-outline',
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  if (d.toDateString() === now.toDateString()) {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function NotificationsScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, notifications, markNotificationsRead, clearNotifications, showToast } =
    useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  // 打开即全部标记已读
  useEffect(() => {
    if (visible) markNotificationsRead();
  }, [visible, markNotificationsRead]);

  const shareOne = async (n: (typeof notifications)[number]) => {
    try {
      await Share.share({ title: n.title, message: toShareText(n) });
    } catch {
      showToast(t('notify.shareFail'));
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
        <Text style={[styles.headerTitle, { color: palette.text }]}>{t('notify.title')}</Text>
        <View style={styles.headerRight}>
          {notifications.length > 0 ? (
            <Pressable
              onPress={clearNotifications}
              hitSlop={8}
              accessibilityLabel={t('notify.clear')}
              style={({ pressed }) => [styles.headerBtn, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="trash-outline" size={18} color={palette.textMuted} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="close" size={22} color={palette.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.sm }}>
        {notifications.length === 0 ? (
          <Text
            style={{
              color: palette.textMuted,
              fontSize: 13.5,
              lineHeight: 20,
              textAlign: 'center',
              marginTop: 48,
            }}
          >
            {t('notify.empty')}
          </Text>
        ) : (
          notifications.map((n) => (
            <View
              key={n.id}
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <View style={styles.cardMain}>
                <Ionicons
                  name={KIND_ICON[n.kind] ?? 'information-circle-outline'}
                  size={16}
                  color={palette.accent}
                  style={{ marginTop: 1 }}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{n.title}</Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 18 }}>
                    {n.body}
                  </Text>
                  <Text style={{ color: palette.textFaint, fontSize: 10.5, marginTop: 2 }}>
                    {formatTime(n.createdAt)}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => shareOne(n)}
                accessibilityLabel={t('notify.shareToChannel')}
                style={({ pressed }) => [
                  styles.shareBtn,
                  { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Ionicons name="paper-plane-outline" size={13} color={palette.accent} />
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                  {t('notify.shareToChannel')}
                </Text>
              </Pressable>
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: space.sm,
  },
  cardMain: {
    flexDirection: 'row',
    gap: space.sm,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: space.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
