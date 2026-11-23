import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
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
import Constants from 'expo-constants';
import { ScreenHeader } from '../components/ScreenHeader';
import { Tip } from '../components/Tip';
import { useI18n } from '../lib/i18n';
import { computePersona, computeStreak } from '../lib/persona';
import { REPO_URL } from '../lib/support';
import { useTabBarHide } from '../lib/useTabBarHide';
import { useStore } from '../store';
import { FEED_COLORS, radius, space } from '../theme';
import type { Avatar } from '../types';
import { AboutScreen } from './AboutScreen';
import { FeedbackScreen } from './FeedbackScreen';
import { SettingsScreen } from './SettingsScreen';
import { StatsScreen } from './StatsScreen';
import { MigrateScreen } from './MigrateScreen';
import { TrashScreen } from './TrashScreen';

export function MeScreen({
  onAddFeed,
  onTabBarVisibility,
}: {
  onAddFeed: () => void;
  onTabBarVisibility?: (hidden: boolean) => void;
}) {
  const {
    palette,
    articles,
    feeds,
    categories,
    notes,
    usageStats,
    trash,
    avatar,
    setAvatar,
    userName,
    setUserName,
    showToast,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [avatarDraft, setAvatarDraft] = useState<Avatar | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const handleTabBarHide = useTabBarHide(onTabBarVisibility);

  const AVATAR_COLORS = FEED_COLORS;
  const EMOJI_CHOICES = [
    '📖', '📰', '🚀', '🌙', '☕', '🎮', '🎨', '🧠',
    '💻', '🎧', '🌏', '🍀', '⚡', '🔥', '🦊', '🐳',
    '🌵', '🌻', '🍩', '🛸', '🧩', '✍️', '🫶', '✨',
  ];

  const saveProfile = () => {
    if (avatarDraft) setAvatar({ emoji: avatarDraft.emoji, color: avatarDraft.color });
    setUserName(nameDraft);
    setAvatarPickerOpen(false);
    showToast(t('me.profileSaved'));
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

  // 设置/关于/回收站/反馈为页内页面（非 tabbar 页）：打开时隐藏标签栏，关闭后恢复
  useEffect(() => {
    onTabBarVisibility?.(
      settingsOpen || migrateOpen || trashOpen || aboutOpen || feedbackOpen
    );
  }, [
    settingsOpen,
    migrateOpen,
    trashOpen,
    aboutOpen,
    feedbackOpen,
    onTabBarVisibility,
  ]);

  const appName = Constants.expoConfig?.name ?? 'drift';
  const version = Constants.expoConfig?.version ?? '1.0.0';

  // 身份卡的实时阅读数据 + 全量画像（身份卡与统计页共用同一引擎）
  const readTotal = articles.filter((a) => a.read).length;
  const unread = articles.length - readTotal;
  const starred = articles.filter((a) => a.starred).length;
  const todayKey = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);
  const streak = useMemo(
    () => computeStreak(usageStats, todayKey),
    [usageStats, todayKey]
  );
  // 当天 23:59:59，从 todayKey 推导（纯函数，避免渲染期取系统时间）
  const endOfToday = useMemo(() => new Date(`${todayKey}T23:59:59`).getTime(), [todayKey]);
  const persona = useMemo(
    () =>
      computePersona({
        articles,
        feeds,
        categories,
        notes,
        usageStats,
        startMs: 0,
        endMs: endOfToday,
        todayKey,
      }),
    [articles, feeds, categories, notes, usageStats, endOfToday, todayKey]
  );
  const personaIcon =
    !persona.enough
      ? 'person'
      : persona.timeKey === 'night' || persona.timeKey === 'evening'
        ? 'moon'
        : 'sunny';

  // 摘要行：零值不显示（未读 0 就不提）
  const summaryParts = useMemo(() => {
    const parts = [t('me.summary.feeds', { n: feeds.length }), t('me.summary.read', { n: readTotal })];
    if (unread > 0) parts.push(t('me.summary.unread', { n: unread }));
    return parts;
  }, [t, feeds.length, readTotal, unread]);

  // 指标 chips：零值自动隐藏，避免「笔记 0 条」这种噪音
  const chips = useMemo(() => {
    const list: { key: string; icon: keyof typeof Ionicons.glyphMap; label: string; accent?: boolean }[] = [];
    if (streak > 0) {
      list.push({ key: 'streak', icon: 'flame', label: t('stats.habitStreak', { n: streak }), accent: true });
    }
    if (starred > 0) {
      list.push({ key: 'starred', icon: 'star', label: t('stats.starredCount', { n: starred }) });
    }
    if (notes.length > 0) {
      list.push({ key: 'notes', icon: 'create-outline', label: t('stats.noteCount', { n: notes.length }) });
    }
    return list;
  }, [t, streak, starred, notes.length]);

  return (
    <>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xs,
          paddingBottom: 86 + insets.bottom,
        }}
        onScroll={handleTabBarHide}
        scrollEventThrottle={24}
      >
        <ScreenHeader
          eyebrow="ME"
          title={t('tab.me')}
          subtitle={t('me.subtitle')}
          right={
            <Tip label={t('settings.migrateScan')}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('settings.migrateScan')}
                onPress={() => setMigrateOpen(true)}
                style={({ pressed }) => [
                  styles.headerIcon,
                  { backgroundColor: palette.surface, borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Ionicons name="qr-code-outline" size={17} color={palette.text} />
              </Pressable>
            </Tip>
          }
        />

        {/* 阅读身份卡：点按进入资料编辑（头像/名字），统计走下方入口 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('me.profileEdit')}
          onPress={() => {
            setAvatarDraft(avatar);
            setNameDraft(userName ?? '');
            setAvatarPickerOpen(true);
          }}
          style={({ pressed }) => [
            styles.profile,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View>
            <View style={[styles.avatar, { backgroundColor: avatar?.color ?? palette.accentSoft }]}>
              {avatar ? (
                <Text style={{ fontSize: 26 }}>{avatar.emoji}</Text>
              ) : (
                <Ionicons
                  name={personaIcon as keyof typeof Ionicons.glyphMap}
                  size={26}
                  color={palette.accent}
                />
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('me.avatarEdit')}
              onPress={() => setAvatarPickerOpen(true)}
              style={({ pressed }) => [
                styles.avatarEditBadge,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Ionicons name="pencil" size={10} color={palette.text} />
            </Pressable>
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <Text numberOfLines={1} style={[styles.personaTitle, { color: palette.text }]}>
              {userName?.trim() || (persona.enough
                ? [
                    t(`stats.personaTime.${persona.timeKey}`),
                    persona.topic ?? t('stats.personaTopicGeneral'),
                    t(`stats.personaDepth.${persona.depthKey}`),
                  ].join(' · ')
                : appName)}
            </Text>
            <Text numberOfLines={1} style={{ color: palette.textMuted, fontSize: 12 }}>
              {persona.enough ? summaryParts.join(' · ') : t('me.tagline')}
            </Text>
            {chips.length > 0 ? (
              <View style={styles.chipRow}>
                {chips.map((chip) => (
                  <View
                    key={chip.key}
                    style={[
                      styles.miniChip,
                      { backgroundColor: chip.accent ? palette.accentSoft : palette.surfaceAlt },
                    ]}
                  >
                    <Ionicons
                      name={chip.icon}
                      size={11}
                      color={chip.accent ? palette.accent : palette.textMuted}
                    />
                    <Text
                      style={{
                        color: chip.accent ? palette.accent : palette.textMuted,
                        fontSize: 10.5,
                        fontWeight: chip.accent ? '700' : '500',
                      }}
                    >
                      {chip.label}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
          <Ionicons name="create-outline" size={16} color={palette.accent} />
        </Pressable>

        {/* 推荐给朋友 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('me.shareTitle')}
          onPress={shareApp}
          style={({ pressed }) => [
            styles.profile,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: palette.accentSoft }]}>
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
          <View style={[styles.shareBtn, { backgroundColor: palette.accent }]}>
            <Ionicons name="share-social-outline" size={14} color={palette.accentText} />
          </View>
        </Pressable>

        {/* 功能入口 */}
        <View
          style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => setStatsOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="stats-chart-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{t('stats.title')}</Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('settings.statsDetail')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setTrashOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="trash-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {t('saved.tabTrash')}
              </Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('me.trashDetail', { n: trash.length })}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setSettingsOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="options-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{t('tab.settings')}</Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('me.settingsDetail')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setAboutOpen(true)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.surfaceAlt }]}>
              <Ionicons name="information-circle-outline" size={16} color={palette.accent} />
            </View>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>{t('about.title')}</Text>
              <Text style={[styles.rowDetail, { color: palette.textMuted }]}>
                {t('about.version')} {version}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textFaint} />
          </Pressable>
        </View>
      </ScrollView>

      {/* 从「我的」进入的设置/统计/扫码/关于：全屏 Modal（RN Modal 天然盖住底部 TabBar） */}
      {settingsOpen ? (
        <View style={[styles.inlineOverlay, { backgroundColor: palette.bg }]}>
          <SettingsScreen onAddFeed={onAddFeed} onClose={() => setSettingsOpen(false)} />
        </View>
      ) : null}
      {statsOpen ? (
        <FullScreenModal visible onClose={() => setStatsOpen(false)}>
          <StatsScreen visible onClose={() => setStatsOpen(false)} />
        </FullScreenModal>
      ) : null}
      {migrateOpen ? (
        <MigrateScreen visible onClose={() => setMigrateOpen(false)} />
      ) : null}
      {trashOpen ? (
        <View style={[styles.inlineOverlay, { backgroundColor: palette.bg }]}>
          <TrashScreen visible onClose={() => setTrashOpen(false)} />
        </View>
      ) : null}
      {aboutOpen ? (
        <View style={[styles.inlineOverlay, { backgroundColor: palette.bg }]}>
          <AboutScreen
            visible
            onClose={() => setAboutOpen(false)}
            onOpenFeedback={() => setFeedbackOpen(true)}
          />
        </View>
      ) : null}
      {feedbackOpen ? (
        <View style={[styles.inlineOverlay, { backgroundColor: palette.bg, zIndex: 20 }]}>
          <FeedbackScreen visible onClose={() => setFeedbackOpen(false)} />
        </View>
      ) : null}

      {avatarPickerOpen ? (
        <Modal transparent animationType="fade" onRequestClose={() => setAvatarPickerOpen(false)}>
          <Pressable
            style={styles.pickerDim}
            onPress={() => setAvatarPickerOpen(false)}
          >
            <Pressable
              style={[styles.pickerCard, { backgroundColor: palette.surface }]}
              onPress={() => undefined}
            >
              <View style={styles.pickerHeader}>
                <Text style={[styles.pickerTitle, { color: palette.text }]}>
                  {t('me.profileTitle')}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.close')}
                  onPress={() => setAvatarPickerOpen(false)}
                  style={({ pressed }) => [
                    styles.pickerClose,
                    { backgroundColor: palette.surfaceAlt, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Ionicons name="close" size={13} color={palette.text} />
                </Pressable>
              </View>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder={t('me.namePlaceholder')}
                placeholderTextColor={palette.textFaint}
                maxLength={16}
                style={[styles.nameInput, { color: palette.text, backgroundColor: palette.surfaceAlt }]}
              />
              <View
                style={[
                  styles.pickerPreview,
                  {
                    backgroundColor: avatarDraft?.color ?? palette.accentSoft,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 32 }}>
                  {avatarDraft?.emoji ?? avatar?.emoji ?? '👤'}
                </Text>
              </View>
              <View style={styles.emojiGrid}>
                {EMOJI_CHOICES.map((emoji) => (
                  <Pressable
                    key={emoji}
                    accessibilityRole="button"
                    accessibilityLabel={emoji}
                    onPress={() =>
                      setAvatarDraft({ emoji, color: avatarDraft?.color ?? AVATAR_COLORS[0] })
                    }
                    style={[
                      styles.emojiCell,
                      { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
                      avatarDraft?.emoji === emoji && {
                        backgroundColor: palette.accentSoft,
                        borderColor: palette.accent,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: avatarDraft?.emoji === emoji ? 20 : 17 }}>
                      {emoji}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.colorRow}>
                {AVATAR_COLORS.map((color) => (
                  <Pressable
                    key={color}
                    accessibilityRole="button"
                    accessibilityLabel={color}
                    onPress={() =>
                      setAvatarDraft((prev) => ({
                        emoji: prev?.emoji ?? '📖',
                        color,
                      }))
                    }
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: color,
                        borderColor: avatarDraft?.color === color ? palette.text : 'transparent',
                      },
                    ]}
                  />
                ))}
              </View>
              <View style={styles.pickerActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setAvatar(null);
                    setAvatarPickerOpen(false);
                    showToast(t('me.avatarResetOk'));
                  }}
                  style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
                >
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    {t('me.avatarClear')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={saveProfile}
                  style={({ pressed }) => [
                    styles.pickerSaveBtn,
                    { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                    {t('common.save')}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

/** 全屏覆盖 Modal：RN Modal 渲染在最顶层，盖住底部 TabBar（非 tab 页面不显示 tabbar） */
function FullScreenModal({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useStore();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.fullScreen, { backgroundColor: palette.bg }]}>{children}</View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    marginHorizontal: space.xl,
    marginTop: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerDim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    zIndex: 30,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radius.xl,
    padding: space.lg,
    gap: space.md,
  },
  nameInput: {
    height: 38,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  pickerTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickerClose: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerPreview: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
  },
  emojiCell: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
  },
  pickerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  shareBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  pickerSaveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionChip: {
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  appName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  personaTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  group: {
    marginHorizontal: space.xl,
    marginTop: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md + 2,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowDetail: {
    fontSize: 11.5,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  fullScreen: {
    flex: 1,
  },
  inlineOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
});
