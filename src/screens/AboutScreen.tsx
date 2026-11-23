import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { SUPPORT_LINKS, primarySupportUrl } from '../lib/support';
import { useStore } from '../store';
import { applyUpdate, checkForUpdate } from '../lib/updates';
import { radius, space, typeScale } from '../theme';

const REPO_URL = 'https://github.com/iQNRen/drift';

export function AboutScreen({
  visible,
  onClose,
  onOpenFeedback,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenFeedback?: () => void;
}) {
  const { palette, remoteBrand, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [updating, setUpdating] = useState(false);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const appName = remoteBrand?.name ?? 'Drift';
  const tagline = remoteBrand?.tagline ?? t('about.tagline');

  const openRepo = () => {
    Linking.openURL(REPO_URL).catch(() => undefined);
  };

  // 分享给朋友：系统分享优先，web 不支持时退回剪贴板
  const shareApp = async () => {
    const text = `${t('me.shareText')}\n${REPO_URL}`;
    try {
      await Share.share({ title: 'Drift', message: text });
    } catch {
      try {
        await navigator.clipboard?.writeText(text);
        showToast(t('me.shareCopied'));
      } catch {
        showToast(t('me.shareFail'));
      }
    }
  };

  const runUpdateCheck = async () => {
    if (updating) return;
    setUpdating(true);
    const res = await checkForUpdate();
    setUpdating(false);
    if (res.status === 'available') {
      Alert.alert(
        t('settings.updateAvailable'),
        t('settings.updateAvailableMessage', { version: res.version ?? '' }),
        [
          { text: t('settings.updateLater'), style: 'cancel' },
          {
            text: t('settings.updateNow'),
            onPress: () => {
              applyUpdate().catch(() => undefined);
            },
          },
        ]
      );
    } else if (res.status === 'none') {
      showToast(t('settings.updateLatest'));
    } else if (res.status === 'unsupported') {
      showToast(t('settings.updateUnsupported'));
    } else {
      showToast(t('settings.updateFail'));
    }
  };

  if (!visible) return null;

  return (
    <View style={[styles.flex, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={styles.pageHeader}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel={t('common.back')}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="arrow-back" size={22} color={palette.text} />
        </Pressable>
        <Text style={[styles.pageTitle, { color: palette.text }]}>{t('about.title')}</Text>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: space.xl,
          paddingBottom: 40,
          gap: space.lg,
        }}
        bounces={false}
      >
        {/* 应用徽标 + 名称 */}
        <View style={styles.hero}>
          <View
            style={[
              styles.logo,
              { backgroundColor: palette.accentSoft, borderColor: palette.border },
            ]}
          >
            <Ionicons name="newspaper-outline" size={30} color={palette.accent} />
          </View>
          <Text style={[styles.appName, { color: palette.text }]}>{appName}</Text>
          <Text style={[styles.tagline, { color: palette.textMuted }]}>{tagline}</Text>
          <View style={[styles.versionChip, { backgroundColor: palette.surfaceAlt }]}>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
              {t('about.version')} {version}
            </Text>
          </View>
        </View>

        {/* 项目介绍 */}
        <View
          style={[styles.card, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            {t('about.introTitle')}
          </Text>
          <Text style={[styles.cardBody, { color: palette.textMuted }]}>
            {t('about.intro')}
          </Text>
        </View>

        {/* 信息行 */}
        <View
          style={[styles.group, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
        >
          <Row palette={palette} label={t('about.version')} value={version} />
          <Divider palette={palette} />
          <Row
            palette={palette}
            label={t('about.repo')}
            value="GitHub ›"
            onPress={openRepo}
            valueColor={palette.accent}
          />
          <Divider palette={palette} />
          <Row palette={palette} label={t('about.tech')} value={t('about.techValue')} />
          <Divider palette={palette} />
          <Row
            palette={palette}
            label={t('settings.updateCheck')}
            value={`${t('settings.updateVersion')} ${version}`}
            onPress={runUpdateCheck}
            valueColor={palette.accent}
          />
          <Divider palette={palette} />
          <Row
            palette={palette}
            label={t('settings.feedback')}
            value="GitHub ›"
            onPress={() => onOpenFeedback?.()}
            valueColor={palette.accent}
          />
        </View>

        {/* 推荐给朋友：分享 App */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('me.shareTitle')}
          onPress={shareApp}
          style={({ pressed }) => [
            styles.recommendCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.recommendAvatar, { backgroundColor: palette.accentSoft }]}>
            <Ionicons name="gift-outline" size={24} color={palette.accent} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '800' }}>
              {t('me.shareTitle')}
            </Text>
            <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 12 }}>
              {t('me.shareDesc')}
            </Text>
          </View>
          <View style={[styles.recommendBtn, { backgroundColor: palette.accent }]}>
            <Ionicons name="share-social-outline" size={14} color={palette.accentText} />
          </View>
        </Pressable>

        {/* 支持开发者：放页面最底部 */}
        <View style={[styles.supportWrap, { borderTopColor: palette.border }]}>
          <View style={[styles.supportAvatar, { backgroundColor: palette.accentSoft }]}>
            <Ionicons name="heart" size={14} color={palette.accent} />
          </View>
          <Text style={[styles.supportTitle, { color: palette.text }]}>
            {t('about.supportTitle')}
          </Text>
          <Text style={[styles.supportDesc, { color: palette.textMuted }]}>
            {t('about.supportDesc')}
          </Text>
          <View style={[styles.supportQrWrap, { backgroundColor: palette.surface }]}>
            <QRCode value={primarySupportUrl()} size={64} />
            <Text style={[styles.supportQrHint, { color: palette.textFaint }]}>
              {t('about.supportScan')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => Linking.openURL(SUPPORT_LINKS.githubSponsors).catch(() => undefined)}
            style={({ pressed }) => [
              styles.supportBtn,
              { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Ionicons name="logo-github" size={14} color={palette.accentText} />
            <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
              {t('about.supportGithub')}
            </Text>
          </Pressable>
          {SUPPORT_LINKS.afdian ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => Linking.openURL(SUPPORT_LINKS.afdian).catch(() => undefined)}
              style={({ pressed }) => [
                styles.supportBtnGhost,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons name="heart-outline" size={14} color={palette.text} />
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                {t('about.supportAfdian')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={[styles.footer, { color: palette.textFaint }]}>
          © 2026 iQNRen · Drift
        </Text>
      </ScrollView>
    </View>
  );
}

function Row({
  palette,
  label,
  value,
  onPress,
  valueColor,
}: {
  palette: ReturnType<typeof useStore>['palette'];
  label: string;
  value: string;
  onPress?: () => void;
  valueColor?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.65 : 1 }]}
    >
      <Text style={[styles.rowLabel, { color: palette.text }]}>{label}</Text>
      <Text
        numberOfLines={1}
        style={[styles.rowValue, { color: valueColor ?? palette.textMuted }]}
      >
        {value}
      </Text>
    </Pressable>
  );
}

function Divider({ palette }: { palette: ReturnType<typeof useStore>['palette'] }) {
  return <View style={[styles.divider, { backgroundColor: palette.border }]} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  pageTitle: {
    fontSize: typeScale.title,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.lg,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 12.5,
  },
  versionChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  cardBody: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  group: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: 13,
  },
  rowLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  rowValue: {
    fontSize: 13,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  supportWrap: {
    alignItems: 'center',
    gap: 6,
    marginTop: space.xs,
    paddingTop: space.sm,
  },
  supportAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  supportDesc: {
    fontSize: 11,
    textAlign: 'center',
  },
  supportQrWrap: {
    alignItems: 'center',
    padding: 6,
    borderRadius: radius.md,
    gap: 3,
  },
  supportQrHint: {
    fontSize: 9.5,
  },
  supportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  supportBtnGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  footer: {
    fontSize: 11,
    textAlign: 'center',
  },
  recommendCard: {
    marginTop: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  recommendAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
});
