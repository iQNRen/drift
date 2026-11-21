import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.flex}>
        <Pressable style={styles.overlay} onPress={onClose}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: palette.surface,
                paddingBottom: Math.max(insets.bottom, space.lg) + space.md,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: palette.border }]} />
            <Text style={[styles.title, { color: palette.text }]}>{t('about.title')}</Text>

            <ScrollView contentContainerStyle={{ gap: space.lg }} bounces={false}>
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

              {/* 赞助：二维码扫码直达 + 链接按钮 */}
              <View
                style={[
                  styles.supportCard,
                  { backgroundColor: palette.accentSoft, borderColor: palette.border },
                ]}
              >
                <View style={styles.supportHead}>
                  <Ionicons name="heart" size={15} color={palette.accent} />
                  <Text style={[styles.supportTitle, { color: palette.text }]}>
                    {t('about.supportTitle')}
                  </Text>
                </View>
                <Text style={[styles.supportDesc, { color: palette.textMuted }]}>
                  {t('about.supportDesc')}
                </Text>
                <View style={styles.supportBody}>
                  <View style={[styles.supportQrWrap, { backgroundColor: palette.surface }]}>
                    <QRCode value={primarySupportUrl()} size={96} />
                    <Text style={[styles.supportQrHint, { color: palette.textFaint }]}>
                      {t('about.supportScan')}
                    </Text>
                  </View>
                  <View style={styles.supportLinks}>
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
                          styles.supportBtn,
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
                </View>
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
                  onPress={() => {
                    onClose();
                    runUpdateCheck();
                  }}
                  valueColor={palette.accent}
                />
                <Divider palette={palette} />
                <Row
                  palette={palette}
                  label={t('settings.feedback')}
                  value="GitHub ›"
                  onPress={() => {
                    onClose();
                    onOpenFeedback?.();
                  }}
                  valueColor={palette.accent}
                />
              </View>

              <Text style={[styles.footer, { color: palette.textFaint }]}>
                © 2026 iQNRen · Drift
              </Text>
            </ScrollView>
          </View>
        </Pressable>
      </View>
    </Modal>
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
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    maxHeight: '84%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.xs,
  },
  title: {
    fontSize: typeScale.headline + 2,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: space.md,
    gap: space.sm,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  supportCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.md,
  },
  supportHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  supportTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  supportDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  supportBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  supportQrWrap: {
    alignItems: 'center',
    padding: 10,
    borderRadius: radius.md,
    gap: 6,
  },
  supportQrHint: {
    fontSize: 9.5,
  },
  supportLinks: {
    flex: 1,
    gap: 8,
  },
  supportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  versionChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    marginTop: 2,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: 12.5,
    lineHeight: 20,
  },
  group: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
  },
  rowLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  rowValue: {
    flexShrink: 1,
    fontSize: 12.5,
    textAlign: 'right',
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
    paddingTop: space.sm,
  },
});
