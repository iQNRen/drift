import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { channelReady } from '../lib/channels';
import { toShareText } from '../lib/notify';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';
import type { AppNotificationKind, NotifyChannel, NotifyChannelConfig } from '../types';

const KIND_ICON: Record<AppNotificationKind, keyof typeof Ionicons.glyphMap> = {
  new_articles: 'reader-outline',
  daily: 'sparkles-outline',
  system: 'information-circle-outline',
};

const CHANNELS: {
  key: NotifyChannel;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  { key: 'telegram', icon: 'send', color: '#229ED9' },
  { key: 'feishu', icon: 'chatbubble-ellipses', color: '#3370FF' },
  { key: 'wechat', icon: 'logo-wechat', color: '#07C160' },
];

const CHANNEL_NAME: Record<NotifyChannel, string> = {
  telegram: 'Telegram',
  feishu: '飞书',
  wechat: '微信',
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
  const {
    palette,
    notifications,
    markNotificationsRead,
    clearNotifications,
    showToast,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState<NotifyChannel | null>(null);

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
        <View style={styles.headerLeft}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('notify.title')}</Text>
        </View>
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
        {/* 第三方推送渠道配置 */}
        <View
          style={[styles.channelCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('notify.channelsTitle')}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, lineHeight: 18 }}>
            {t('notify.channelsDesc')}
          </Text>
          <View style={{ height: space.sm }} />
          {CHANNELS.map((item, index) => (
            <View key={item.key}>
              {index > 0 ? (
                <View
                  style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }}
                />
              ) : null}
              <ChannelRow
                channel={item.key}
                icon={item.icon}
                color={item.color}
                expanded={expanded === item.key}
                onToggle={() => setExpanded(expanded === item.key ? null : item.key)}
                palette={palette}
              />
            </View>
          ))}
          <Text style={{ color: palette.textFaint, fontSize: 10.5, lineHeight: 16, marginTop: 6 }}>
            {t('notify.boundary')}
          </Text>
        </View>

        {/* 通知列表 */}
        <Text style={[styles.sectionTitle, { color: palette.text, marginTop: space.sm }]}>
          {t('notify.historyTitle')}
        </Text>
        {notifications.length === 0 ? (
          <Text
            style={{
              color: palette.textMuted,
              fontSize: 13.5,
              lineHeight: 20,
              textAlign: 'center',
              marginTop: 32,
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

function ChannelRow({
  channel,
  icon,
  color,
  expanded,
  onToggle,
  palette,
}: {
  channel: NotifyChannel;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  expanded: boolean;
  onToggle: () => void;
  palette: ReturnType<typeof useStore>['palette'];
}) {
  const { t } = useI18n();
  const { notifyChannels, setNotifyChannel, removeNotifyChannel, sendChannelTest, showToast } =
    useStore();
  const base: NotifyChannelConfig =
    notifyChannels.find((c) => c.channel === channel) ?? { channel, enabled: false };
  const ready = channelReady(base);
  const update = (patch: Partial<NotifyChannelConfig>) =>
    setNotifyChannel({ ...base, ...patch });

  const test = async () => {
    const ok = await sendChannelTest(channel);
    showToast(ok ? t('notify.testOk') : t('notify.testFail'));
  };

  const inputStyle = [
    styles.channelInput,
    { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt },
  ];
  const labelStyle = { color: palette.textMuted, fontSize: 11, fontWeight: '600' as const };

  return (
    <View>
      <Pressable onPress={onToggle} style={styles.channelRow}>
        <View style={[styles.channelIcon, { backgroundColor: `${color}1A` }]}>
          <Ionicons name={icon} size={15} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '700' }}>
            {CHANNEL_NAME[channel]}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
            {ready ? t('notify.configured') : t('notify.unconfigured')}
          </Text>
        </View>
        <Pressable
          onPress={() => update({ enabled: !base.enabled })}
          accessibilityRole="switch"
          accessibilityState={{ checked: base.enabled }}
          style={({ pressed }) => [
            styles.channelSwitch,
            {
              backgroundColor: base.enabled ? palette.accent : palette.surfaceAlt,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.channelSwitchDot,
              {
                backgroundColor: base.enabled ? palette.accentText : palette.textFaint,
                transform: [{ translateX: base.enabled ? 16 : 0 }],
              },
            ]}
          />
        </Pressable>
      </Pressable>

      {expanded ? (
        <View style={styles.channelBody}>
          {channel === 'telegram' ? (
            <>
              <Text style={labelStyle}>{t('notify.telegramToken')}</Text>
              <TextInput
                value={base.botToken ?? ''}
                onChangeText={(v) => update({ botToken: v.trim() })}
                placeholder="123456:ABC-DEF…"
                placeholderTextColor={palette.textFaint}
                style={inputStyle}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={labelStyle}>{t('notify.telegramChatId')}</Text>
              <TextInput
                value={base.chatId ?? ''}
                onChangeText={(v) => update({ chatId: v.trim() })}
                placeholder="123456789"
                placeholderTextColor={palette.textFaint}
                style={inputStyle}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          ) : channel === 'feishu' ? (
            <>
              <Text style={labelStyle}>{t('notify.feishuWebhook')}</Text>
              <TextInput
                value={base.webhook ?? ''}
                onChangeText={(v) => update({ webhook: v.trim() })}
                placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/…"
                placeholderTextColor={palette.textFaint}
                style={inputStyle}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          ) : (
            <>
              <Text style={labelStyle}>{t('notify.wechatProvider')}</Text>
              <View style={styles.providerRow}>
                {(['serverchan', 'pushplus'] as const).map((p) => {
                  const active = (base.provider ?? 'serverchan') === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => update({ provider: p })}
                      style={[
                        styles.providerBtn,
                        {
                          borderColor: active ? palette.accent : palette.border,
                          backgroundColor: active ? palette.accentSoft : palette.surfaceAlt,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? palette.accent : palette.textMuted,
                          fontSize: 11.5,
                          fontWeight: '600',
                        }}
                      >
                        {p === 'serverchan' ? t('notify.serverchan') : t('notify.pushplus')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={labelStyle}>{t('notify.wechatSendKey')}</Text>
              <TextInput
                value={base.sendKey ?? ''}
                onChangeText={(v) => update({ sendKey: v.trim() })}
                placeholder={base.provider === 'pushplus' ? 'PushPlus token' : 'SCT…'}
                placeholderTextColor={palette.textFaint}
                style={inputStyle}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          )}

          <View style={styles.channelActions}>
            <Pressable
              onPress={test}
              disabled={!ready}
              style={({ pressed }) => [
                styles.channelTest,
                {
                  backgroundColor: palette.accent,
                  opacity: !ready ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="flash-outline" size={13} color={palette.accentText} />
              <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                {t('notify.test')}
              </Text>
            </Pressable>
            {notifyChannels.some((c) => c.channel === channel) ? (
              <Pressable
                onPress={() => removeNotifyChannel(channel)}
                hitSlop={8}
                style={({ pressed }) => [styles.channelRemove, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="trash-outline" size={16} color={palette.danger} />
                <Text style={{ color: palette.danger, fontSize: 12, fontWeight: '600' }}>
                  {t('notify.removeChannel')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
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
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  channelCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: 9,
  },
  channelIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelSwitch: {
    width: 34,
    height: 20,
    borderRadius: 10,
    padding: 2,
    justifyContent: 'center',
  },
  channelSwitchDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  channelBody: {
    paddingBottom: 10,
    gap: 6,
  },
  channelInput: {
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  providerRow: {
    flexDirection: 'row',
    gap: space.sm,
  },
  providerBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  channelActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  channelTest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  channelRemove: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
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
