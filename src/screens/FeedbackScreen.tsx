import React, { useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { radius, space, typeScale } from '../theme';

type Kind = 'bug' | 'idea';
type Attachment = { uri: string; kind: 'image' | 'video'; name: string };

const REPO = 'https://github.com/iQNRen/drift/issues/new';
const MAX_ATTACH = 4;

export function FeedbackScreen({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette, showToast } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Kind>('bug');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const pickAttachments = async () => {
    if (attachments.length >= MAX_ATTACH) {
      showToast(t('feedback.attachLimit'));
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast(t('feedback.permDenied'));
      return;
    }
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_ATTACH - attachments.length,
        quality: 0.7,
      });
    } catch {
      showToast(t('feedback.attachFail'));
      return;
    }
    if (result.canceled || !result.assets?.length) return;
    const picked = result.assets.map((asset, index): Attachment => {
      const isVideo = asset.type === 'video';
      const ext = isVideo ? 'mp4' : 'jpg';
      const name = asset.fileName ?? `附件-${index + 1}.${ext}`;
      return { uri: asset.uri, kind: isVideo ? 'video' : 'image', name };
    });
    setAttachments((prev) => [...prev, ...picked].slice(0, MAX_ATTACH));
  };

  const submit = () => {
    if (!title.trim() || !body.trim()) {
      showToast(t('feedback.empty'));
      return;
    }
    const env = `\n\n---\nDrift v${version} · ${Platform.OS} · ${Platform.Version}`;
    // GitHub issue 无法直接接收本地文件（匿名），列出附件并引导提交页拖拽上传
    const attach =
      attachments.length > 0
        ? `\n\n---\n${t('feedback.attachSection')}：\n${attachments
            .map((a) => `- ${a.kind === 'image' ? '📷' : '🎬'} ${a.name}`)
            .join('\n')}\n${t('feedback.attachHint')}`
        : '';
    const issueTitle = `[${kind === 'bug' ? t('feedback.bugLabel') : t('feedback.ideaLabel')}] ${title.trim()}`;
    const url = `${REPO}?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(
      body.trim() + env + attach
    )}`;
    Linking.openURL(url)
      .then(onClose)
      .catch(() => showToast(t('feedback.openFail')));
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
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('feedback.title')}</Text>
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

      <ScrollView
        contentContainerStyle={{ padding: space.xl, gap: space.lg }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19 }}>
          {t('feedback.hint')}
        </Text>

        {/* 类型选择 */}
        <View style={styles.kindRow}>
          {(['bug', 'idea'] as Kind[]).map((item) => {
            const active = kind === item;
            return (
              <Pressable
                key={item}
                onPress={() => setKind(item)}
                style={[
                  styles.kindBtn,
                  { borderColor: active ? palette.accent : palette.border },
                  active && { backgroundColor: palette.accentSoft },
                ]}
              >
                <Ionicons
                  name={item === 'bug' ? 'bug-outline' : 'bulb-outline'}
                  size={15}
                  color={active ? palette.accent : palette.textMuted}
                />
                <Text
                  style={{
                    color: active ? palette.accent : palette.textMuted,
                    fontSize: 13,
                    fontWeight: '600',
                  }}
                >
                  {item === 'bug' ? t('feedback.bugLabel') : t('feedback.ideaLabel')}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
            {t('feedback.titleLabel')}
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('feedback.titlePlaceholder')}
            placeholderTextColor={palette.textFaint}
            style={[
              styles.input,
              { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt },
            ]}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
            {t('feedback.bodyLabel')}
          </Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            placeholder={t('feedback.bodyPlaceholder')}
            placeholderTextColor={palette.textFaint}
            style={[
              styles.input,
              styles.bodyInput,
              { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt },
            ]}
          />
        </View>

        {/* 图片 / 视频附件（提交后引导拖拽上传到 GitHub） */}
        <View style={{ gap: space.sm }}>
          <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '600' }}>
            {t('feedback.attachLabel')}
          </Text>
          <View style={styles.attachRow}>
            {attachments.map((attach, index) => (
              <View
                key={`${attach.uri}-${index}`}
                style={[styles.attachItem, { borderColor: palette.border }]}
              >
                {attach.kind === 'image' ? (
                  <Image source={{ uri: attach.uri }} style={styles.attachThumb} resizeMode="cover" />
                ) : (
                  <View
                    style={[
                      styles.attachThumb,
                      styles.videoThumb,
                      { backgroundColor: palette.surfaceAlt },
                    ]}
                  >
                    <Ionicons name="videocam" size={22} color={palette.textMuted} />
                  </View>
                )}
                <Pressable
                  onPress={() =>
                    setAttachments((prev) => prev.filter((_, i) => i !== index))
                  }
                  hitSlop={6}
                  style={[styles.attachRemove, { backgroundColor: palette.danger }]}
                >
                  <Ionicons name="close" size={12} color={palette.accentText} />
                </Pressable>
                <Text numberOfLines={1} style={[styles.attachName, { color: palette.textMuted }]}>
                  {attach.name}
                </Text>
              </View>
            ))}
            {attachments.length < MAX_ATTACH ? (
              <Pressable
                onPress={pickAttachments}
                style={({ pressed }) => [
                  styles.attachAdd,
                  { borderColor: palette.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Ionicons name="add" size={20} color={palette.accent} />
                <Text style={{ color: palette.accent, fontSize: 10, fontWeight: '600' }}>
                  {t('feedback.attachAdd')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={{ color: palette.textFaint, fontSize: 10.5, lineHeight: 16 }}>
            {t('feedback.attachHint')}
          </Text>
        </View>

        <Pressable
          onPress={submit}
          style={({ pressed }) => [
            styles.submit,
            { backgroundColor: palette.accent, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="logo-github" size={16} color={palette.accentText} />
          <Text style={{ color: palette.accentText, fontWeight: '700', fontSize: 13.5 }}>
            {t('feedback.submit')}
          </Text>
        </Pressable>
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
  kindRow: {
    flexDirection: 'row',
    gap: space.sm,
  },
  kindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    fontSize: 13,
  },
  bodyInput: {
    minHeight: 140,
    textAlignVertical: 'top',
  },
  attachRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  attachItem: {
    width: 86,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 3,
    gap: 4,
  },
  attachThumb: {
    width: '100%',
    height: 68,
    borderRadius: radius.sm,
  },
  videoThumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachName: {
    fontSize: 9.5,
    paddingHorizontal: 2,
  },
  attachAdd: {
    width: 86,
    height: 86,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 11,
    minWidth: 176,
    borderRadius: radius.pill,
  },
});
