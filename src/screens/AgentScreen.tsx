import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AgentContext } from '../lib/agent';
import { AGENT_QUICK, runAgent } from '../lib/agent';
import { RichText } from '../components/RichText';
import { useI18n, type I18nKey } from '../lib/i18n';
import { downloadBackup, loadWebDavConfig, uploadBackup } from '../lib/webdav';
import { useStore } from '../store';
import { radius, space } from '../theme';
import type { AgentChatMsg } from '../types';

type AgentMsg = AgentChatMsg;

// 极简 Web Speech API 类型（仅声明用到的成员，避免引入完整 DOM 类型）
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

const QUICK_ICONS: Partial<Record<I18nKey, keyof typeof Ionicons.glyphMap>> = {
  'agent.quickOverview': 'mail-unread-outline',
  'agent.quickSummarize3': 'sparkles-outline',
  'agent.quickSearch': 'search-outline',
  'agent.quickAddSspai': 'add-circle-outline',
  'agent.quickBackup': 'cloud-upload-outline',
};

const CAPABILITIES: I18nKey[] = [
  'agent.capUnread',
  'agent.capSearch',
  'agent.capSummarize',
  'agent.capAdd',
  'agent.capBackup',
];

export function AgentScreen({
  visible,
  onClose,
  onOpenArticle,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenArticle: (id: string) => void;
}) {
  const {
    palette,
    articles,
    feeds,
    markAllRead,
    addFeed,
    refreshAll,
    getSnapshot,
    applyBackup,
    showToast,
    agentSessions,
    activeAgentSessionId,
    createAgentSession,
    appendAgentMessage,
    setActiveAgentSession,
    deleteAgentSession,
  } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  // 原生语音识别事件（Android/iOS）。Web 端走 Web Speech，这里监听但不处理。
  useSpeechRecognitionEvent('result', (event) => {
    if (Platform.OS === 'web') return;
    if (!event.isFinal) return;
    const transcript = event.results?.[0]?.transcript ?? '';
    if (transcript) setInput((prev) => (prev ? `${prev}${transcript}` : transcript));
  });
  useSpeechRecognitionEvent('error', (event) => {
    if (Platform.OS === 'web') return;
    setListening(false);
    showToast(
      event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? t('agent.micDenied')
        : t('agent.micError')
    );
  });
  useSpeechRecognitionEvent('end', () => {
    if (Platform.OS === 'web') return;
    setListening(false);
  });

  // 当前激活会话（无激活则回退第一个；都没有则为 null，首次发送自动新建）
  const activeSession =
    agentSessions.find((s) => s.id === activeAgentSessionId) ?? agentSessions[0] ?? null;
  const messages = activeSession?.messages ?? [];

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(timer);
  }, [visible, messages.length, busy]);

  // 关闭时停掉语音识别（Web Speech 与原生 expo-speech-recognition 都停）
  useEffect(() => {
    if (!visible) {
      try {
        recogRef.current?.stop();
      } catch {
        // noop
      }
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        // noop
      }
      const timer = setTimeout(() => setListening(false), 0);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  const ctx: AgentContext = {
    articles,
    feeds,
    markAllRead,
    addFeed,
    refreshAll,
    backup: async () => {
      const config = await loadWebDavConfig();
      if (!config.baseUrl || !config.username) {
        throw new Error(t('agent.webdavNeedConfig'));
      }
      const snapshot = getSnapshot();
      await uploadBackup(config, snapshot);
      return t('agent.webdavUploaded', { feeds: snapshot.feeds.length, articles: snapshot.articles.length });
    },
    restore: async () => {
      const config = await loadWebDavConfig();
      if (!config.baseUrl || !config.username) {
        throw new Error(t('agent.webdavNeedConfigShort'));
      }
      const payload = await downloadBackup(config);
      applyBackup(payload);
      return t('agent.webdavRestored', { feeds: payload.feeds.length, articles: payload.articles.length });
    },
  };

  const send = async (raw?: string) => {
    const content = (raw ?? input).trim();
    if (!content || busy) return;
    setInput('');
    // eslint-disable-next-line react-hooks/purity -- 事件回调内生成时间戳是合理副作用
    const stamp = Date.now();
    // 无会话时自动新建一个，再写入
    const sid = activeSession ? activeSession.id : createAgentSession();
    appendAgentMessage(sid, { id: `u${stamp}`, role: 'user', text: content, ts: stamp });
    setBusy(true);
    try {
      const reply = await runAgent(content, ctx);
      appendAgentMessage(sid, {
        id: `a${stamp}`,
        role: 'agent',
        ts: stamp,
        ...reply,
      });
    } catch {
      appendAgentMessage(sid, {
        id: `e${stamp}`,
        role: 'agent',
        ts: stamp,
        text: t('agent.error'),
      });
    } finally {
      setBusy(false);
    }
  };

  const pickAndSendImage = async () => {
    if (busy) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast(t('agent.imagePermDenied'));
      return;
    }
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: true,
      });
    } catch {
      showToast(t('agent.imagePickFail'));
      return;
    }
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      showToast(t('agent.imageReadFail'));
      return;
    }
    if (asset.base64.length > 4_000_000) {
      showToast(t('agent.imageTooLarge'));
      return;
    }
    const mime = asset.mimeType ?? 'image/jpeg';
    const dataUrl = `data:${mime};base64,${asset.base64}`;
    const text = input.trim();
    setInput('');
    // eslint-disable-next-line react-hooks/purity -- 事件回调内生成时间戳是合理副作用
    const stamp = Date.now();
    const sid = activeSession ? activeSession.id : createAgentSession();
    appendAgentMessage(sid, {
      id: `u${stamp}`,
      role: 'user',
      text: text || '📷',
      ts: stamp,
      image: dataUrl,
    });
    setBusy(true);
    try {
      const reply = await runAgent(text || '请描述这张图片。', ctx, dataUrl);
      appendAgentMessage(sid, {
        id: `a${stamp}`,
        role: 'agent',
        ts: stamp,
        ...reply,
      });
    } catch {
      appendAgentMessage(sid, {
        id: `e${stamp}`,
        role: 'agent',
        ts: stamp,
        text: t('agent.error'),
      });
    } finally {
      setBusy(false);
    }
  };

  const startListening = async () => {
    if (Platform.OS !== 'web') {
      // 原生：expo-speech-recognition（系统语音识别，Android SpeechRecognizer / iOS SFSpeechRecognizer）
      try {
        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        if (!perm.granted) {
          // 区分「可重问」与「永久拒绝（不再询问，只能去系统设置开启）」
          showToast(perm.canAskAgain ? t('agent.micDenied') : t('agent.micDeniedForever'));
          return;
        }
        // 能力探测：无可用识别服务时明确提示（区分"权限被拒"与"设备无识别服务"两种无声失败）
        if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
          showToast(t('agent.micNoService'));
          return;
        }
        ExpoSpeechRecognitionModule.start({
          lang: 'zh-CN',
          interimResults: true,
          continuous: false,
        });
        setListening(true);
      } catch {
        showToast(t('agent.micStartFail'));
      }
      return;
    }
    // Web：Web Speech API
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showToast(t('agent.micUnsupported'));
      return;
    }
    try {
      const recog = new SR();
      recog.lang = 'zh-CN';
      recog.interimResults = true;
      recog.continuous = false;
      recog.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          if (event.results[i].isFinal) transcript += event.results[i][0].transcript;
        }
        if (transcript) setInput((prev) => (prev ? `${prev}${transcript}` : transcript));
      };
      recog.onerror = (event) => {
        setListening(false);
        showToast(
          event.error === 'not-allowed' ? t('agent.micDenied') : t('agent.micError')
        );
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      setListening(true);
      recog.start();
    } catch {
      setListening(false);
      showToast(t('agent.micStartFail'));
    }
  };

  const stopListening = () => {
    if (Platform.OS !== 'web') {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        // noop
      }
    } else {
      try {
        recogRef.current?.stop();
      } catch {
        // noop
      }
    }
    setListening(false);
  };

  const onlyWelcome = messages.length === 0;

  return (
    <>
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: palette.bg,
                paddingBottom: Math.max(insets.bottom, space.sm),
              },
            ]}
            onPress={() => undefined}
          >
            <View style={[styles.handle, { backgroundColor: palette.border }]} />

            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Pressable
                  onPress={onClose}
                  hitSlop={10}
                  accessibilityLabel={t('common.back')}
                  style={({ pressed }) => [
                    styles.closeButton,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <Ionicons name="arrow-back" size={18} color={palette.text} />
                </Pressable>
                <View style={[styles.mark, { backgroundColor: palette.accentSoft }]}>
                  <Ionicons name="sparkles" size={16} color={palette.accent} />
                </View>
                <View>
                  <View style={styles.titleRow}>
                    <Text style={[styles.title, { color: palette.text }]}>{t('agent.title')}</Text>
                    <View style={[styles.statusDot, { backgroundColor: '#2FB344' }]} />
                    <Text style={{ color: '#2FB344', fontSize: 10.5, fontWeight: '700' }}>
                      {t('agent.online')}
                    </Text>
                  </View>
                  <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                    {t('agent.subtitle')}
                  </Text>
                </View>
              </View>
              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => setSessionsOpen(true)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t('agent.sessions')}
                  style={({ pressed }) => [
                    styles.closeButton,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <Ionicons name="chatbubbles-outline" size={16} color={palette.text} />
                </Pressable>
                <Pressable
                  onPress={onClose}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.closeButton,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <Ionicons name="close" size={17} color={palette.text} />
                </Pressable>
              </View>
            </View>

            <ScrollView
              ref={scrollRef}
              style={styles.messages}
              contentContainerStyle={{ padding: space.lg, gap: 12 }}
              keyboardShouldPersistTaps="handled"
            >
              {onlyWelcome ? (
                <WelcomeCard palette={palette} />
              ) : (
                messages.map((message) => (
                  <Bubble
                    key={message.id}
                    message={message}
                    palette={palette}
                    onOpenArticle={onOpenArticle}
                  />
                ))
              )}
              {busy ? (
                <View
                  style={[
                    styles.busyBubble,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    {t('agent.thinking')}
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.quickScroll}
              contentContainerStyle={styles.quickRow}
              keyboardShouldPersistTaps="handled"
            >
              {AGENT_QUICK.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => send(t(item))}
                  style={({ pressed }) => [
                    styles.quickChip,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <Ionicons name={QUICK_ICONS[item] ?? 'flash-outline'} size={12} color={palette.accent} />
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>{t(item)}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View
              style={[
                styles.inputBar,
                {
                  backgroundColor: palette.surface,
                  borderColor: listening ? palette.accent : palette.border,
                },
              ]}
            >
              <Pressable
                onPress={pickAndSendImage}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('agent.imageLabel')}
                style={({ pressed }) => [
                  styles.micButton,
                  { opacity: pressed || busy ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="image-outline" size={18} color={palette.textMuted} />
              </Pressable>
              <Pressable
                onPress={listening ? stopListening : startListening}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={listening ? t('agent.micStopLabel') : t('agent.micLabel')}
                style={({ pressed }) => [
                  styles.micButton,
                  {
                    backgroundColor: listening ? palette.accentSoft : 'transparent',
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={listening ? 'mic' : 'mic-outline'}
                  size={18}
                  color={listening ? palette.accent : palette.textMuted}
                />
              </Pressable>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={listening ? t('agent.placeholderListening') : t('agent.placeholder')}
                placeholderTextColor={palette.textFaint}
                style={[styles.input, { color: palette.text, outlineWidth: 0 }]}
                returnKeyType="send"
                onSubmitEditing={() => send()}
                autoCorrect={false}
              />
              <Pressable
                onPress={() => send()}
                disabled={busy || input.trim().length === 0}
                style={({ pressed }) => [
                  styles.sendButton,
                  {
                    backgroundColor: palette.accent,
                    opacity: busy || input.trim().length === 0 ? 0.35 : pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons name="arrow-up" size={16} color={palette.accentText} />
              </Pressable>
            </View>

            <Text style={[styles.footnote, { color: palette.textFaint }]}>
              {listening ? t('agent.footnoteListening') : t('agent.footnote')}
            </Text>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>

    {/* 聊天记录 / 会话管理 */}
    <Modal
      visible={sessionsOpen}
      transparent
      animationType="slide"
      onRequestClose={() => setSessionsOpen(false)}
    >
      <View style={styles.flex}>
        <Pressable style={styles.overlay} onPress={() => setSessionsOpen(false)}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: palette.bg,
                paddingBottom: Math.max(insets.bottom, space.sm),
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: palette.border }]} />
            <View style={styles.sessionsHeader}>
              <Text style={[styles.sessionsTitle, { color: palette.text }]}>
                {t('agent.sessions')}
              </Text>
              <Pressable
                onPress={() => {
                  setSessionsOpen(false);
                  createAgentSession();
                }}
                style={({ pressed }) => [
                  styles.sessionsNew,
                  {
                    backgroundColor: palette.accent,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons name="add" size={15} color={palette.accentText} />
                <Text style={{ color: palette.accentText, fontSize: 12.5, fontWeight: '700' }}>
                  {t('agent.newChat')}
                </Text>
              </Pressable>
            </View>

            <ScrollView style={styles.sessionsList} keyboardShouldPersistTaps="handled">
              {agentSessions.length === 0 ? (
                <Text style={[styles.sessionsEmpty, { color: palette.textMuted }]}>
                  {t('agent.noSessions')}
                </Text>
              ) : (
                agentSessions.map((session) => {
                  const active = session.id === activeSession?.id;
                  const last = session.messages[session.messages.length - 1];
                  const time = last
                    ? new Date(last.ts).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';
                  return (
                    <Pressable
                      key={session.id}
                      onPress={() => {
                        setActiveAgentSession(session.id);
                        setSessionsOpen(false);
                      }}
                      style={({ pressed }) => [
                        styles.sessionRow,
                        {
                          backgroundColor: active ? palette.surfaceAlt : palette.surface,
                          borderColor: active ? palette.accent : palette.border,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <View style={styles.sessionMain}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.sessionTitle,
                            { color: active ? palette.accent : palette.text },
                          ]}
                        >
                          {session.title}
                        </Text>
                        <Text style={[styles.sessionMeta, { color: palette.textMuted }]}>
                          {session.messages.length} · {time}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => deleteAgentSession(session.id)}
                        hitSlop={8}
                        accessibilityLabel={t('agent.deleteSession')}
                        style={({ pressed }) => [
                          styles.sessionDelete,
                          { opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={16} color={palette.danger} />
                      </Pressable>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </Pressable>
      </View>
    </Modal>
    </>
  );
}

function WelcomeCard({ palette }: { palette: ReturnType<typeof useStore>['palette'] }) {
  const { t } = useI18n();
  return (
    <View style={styles.welcomeWrap}>
      <View
        style={[
          styles.welcomeCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={[styles.welcomeMark, { backgroundColor: palette.accentSoft }]}>
          <Ionicons name="sparkles" size={26} color={palette.accent} />
        </View>
        <Text style={[styles.welcomeTitle, { color: palette.text }]}>
          {t('agent.welcomeTitle')}
        </Text>
        <Text style={[styles.welcomeSub, { color: palette.textMuted }]}>
          {t('agent.welcomeSub')}
        </Text>
        <View style={styles.capRow}>
          {CAPABILITIES.map((item) => (
            <View
              key={item}
              style={[styles.capChip, { backgroundColor: palette.surfaceAlt }]}
            >
              <Text style={{ color: palette.textMuted, fontSize: 11 }}>{t(item)}</Text>
            </View>
          ))}
        </View>
      </View>
      <Text style={[styles.hint, { color: palette.textFaint }]}>
        {t('agent.hint')}
      </Text>
    </View>
  );
}

function Bubble({
  message,
  palette,
  onOpenArticle,
}: {
  message: AgentMsg;
  palette: ReturnType<typeof useStore>['palette'];
  onOpenArticle: (id: string) => void;
}) {
  const isUser = message.role === 'user';
  const time = new Date(message.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '86%',
        gap: 5,
      }}
    >
      <View
        style={[
          styles.bubbleRow,
          { flexDirection: isUser ? 'row-reverse' : 'row' },
        ]}
      >
        {!isUser ? (
          <View style={[styles.bubbleAvatar, { backgroundColor: palette.accentSoft }]}>
            <Ionicons name="sparkles" size={12} color={palette.accent} />
          </View>
        ) : null}
        <View
          style={[
            styles.bubble,
            {
              backgroundColor: isUser ? palette.accent : palette.surface,
              borderColor: isUser ? palette.accent : palette.border,
              borderBottomRightRadius: isUser ? 5 : radius.lg,
              borderBottomLeftRadius: isUser ? radius.lg : 5,
            },
          ]}
        >
          {isUser ? (
            <>
              {message.image ? (
                <Image source={{ uri: message.image }} style={styles.userImage} resizeMode="cover" />
              ) : null}
              {message.text ? (
                <Text
                  style={[
                    styles.msgText,
                    {
                      color: palette.accentText,
                      backgroundColor: message.image ? 'rgba(0,0,0,0.22)' : 'transparent',
                    },
                  ]}
                >
                  {message.text}
                </Text>
              ) : null}
            </>
          ) : (
            <RichText
              text={message.text}
              textColor={palette.text}
              mutedColor={palette.textMuted}
              accentColor={palette.accent}
            />
          )}
        </View>
      </View>

      <Text
        style={[
          styles.timeLabel,
          { color: palette.textFaint, textAlign: isUser ? 'right' : 'left' },
        ]}
      >
        {time}
      </Text>

      {message.articles?.length ? (
        <View style={[styles.articleList, { backgroundColor: palette.surface }]}>
          {message.articles.map((article, index) => (
            <Pressable
              key={article.id}
              onPress={() => onOpenArticle(article.id)}
              style={({ pressed }) => [
                styles.articleRow,
                {
                  borderTopColor: palette.border,
                  borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  numberOfLines={2}
                  style={{ color: palette.text, fontSize: 12.5, fontWeight: '600' }}
                >
                  {article.title}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                  {article.feedTitle} · {article.time}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={13} color={palette.textFaint} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.36)',
  },
  sheet: {
    height: '92%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: space.sm,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: space.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  mark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  sessionsTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sessionsNew: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  sessionsList: {
    flexGrow: 0,
    maxHeight: '60%',
  },
  sessionsEmpty: {
    textAlign: 'center',
    fontSize: 12.5,
    paddingVertical: space.xl,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sessionMain: {
    flex: 1,
    gap: 3,
  },
  sessionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  sessionMeta: {
    fontSize: 10.5,
  },
  sessionDelete: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messages: {
    flex: 1,
  },
  welcomeWrap: {
    paddingTop: space.xl,
    gap: space.lg,
  },
  welcomeCard: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xl,
    paddingHorizontal: space.xl,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  welcomeMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  welcomeSub: {
    fontSize: 12.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  capRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.xs,
  },
  capChip: {
    paddingHorizontal: 10,
    height: 26,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  hint: {
    textAlign: 'center',
    fontSize: 11,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 7,
  },
  bubbleAvatar: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  bubble: {
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  msgText: {
    fontSize: 13,
    lineHeight: 20,
    flexShrink: 1,
    ...({ wordBreak: 'break-word' } as any),
    paddingHorizontal: 2,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
  userImage: {
    width: 150,
    height: 150,
    borderRadius: 10,
    marginBottom: 4,
    backgroundColor: 'rgba(127,127,127,0.2)',
  },
  timeLabel: {
    fontSize: 9.5,
    paddingHorizontal: 2,
  },
  busyBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  articleList: {
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  articleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
  quickScroll: {
    flexGrow: 0,
    width: '100%',
    maxHeight: 42,
  },
  quickRow: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    alignItems: 'center',
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    paddingLeft: space.sm,
    paddingRight: 4,
    height: 46,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  micButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  sendButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footnote: {
    fontSize: 9.5,
    textAlign: 'center',
    paddingTop: 6,
    paddingHorizontal: space.lg,
  },
});
