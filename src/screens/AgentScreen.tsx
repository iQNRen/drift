import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AgentArticleRef, AgentContext } from '../lib/agent';
import { AGENT_QUICK, AGENT_WELCOME, runAgent } from '../lib/agent';
import { downloadBackup, loadWebDavConfig, uploadBackup } from '../lib/webdav';
import { useStore } from '../store';
import { radius, space } from '../theme';

type AgentMsg = {
  id: string;
  role: 'user' | 'agent';
  text: string;
  articles?: AgentArticleRef[];
};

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
  } = useStore();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<AgentMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMessages((prev) =>
      prev.length > 0 ? prev : [{ id: 'welcome', role: 'agent', text: AGENT_WELCOME }]
    );
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(timer);
  }, [visible, messages.length, busy]);

  const ctx: AgentContext = {
    articles,
    feeds,
    markAllRead,
    addFeed,
    refreshAll,
    backup: async () => {
      const config = await loadWebDavConfig();
      if (!config.baseUrl || !config.username) {
        throw new Error('还没配置 WebDAV。到 设置 → WebDAV 备份与恢复 里点「坚果云」，填账号和应用密码。');
      }
      const snapshot = getSnapshot();
      await uploadBackup(config, snapshot);
      return `已上传 ${snapshot.feeds.length} 个订阅源、${snapshot.articles.length} 篇文章到 WebDAV。`;
    },
    restore: async () => {
      const config = await loadWebDavConfig();
      if (!config.baseUrl || !config.username) {
        throw new Error('还没配置 WebDAV。先到设置里填好坚果云地址和账号。');
      }
      const payload = await downloadBackup(config);
      applyBackup(payload);
      return `已从云端恢复 ${payload.feeds.length} 个订阅源、${payload.articles.length} 篇文章。`;
    },
  };

  const send = async (raw?: string) => {
    const content = (raw ?? input).trim();
    if (!content || busy) return;
    setInput('');
    const stamp = Date.now();
    setMessages((prev) => [...prev, { id: `u${stamp}`, role: 'user', text: content }]);
    setBusy(true);
    try {
      const reply = await runAgent(content, ctx);
      setMessages((prev) => [...prev, { id: `a${stamp}`, role: 'agent', ...reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `e${stamp}`, role: 'agent', text: '助手出错了，稍后再试。' },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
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
                <View style={[styles.mark, { backgroundColor: palette.accentSoft }]}>
                  <Ionicons name="sparkles" size={14} color={palette.accent} />
                </View>
                <View>
                  <Text style={[styles.title, { color: palette.text }]}>Drift 助手</Text>
                  <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                    本地工具型 Agent
                  </Text>
                </View>
              </View>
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

            <ScrollView
              ref={scrollRef}
              style={styles.messages}
              contentContainerStyle={{ padding: space.lg, gap: 10 }}
              keyboardShouldPersistTaps="handled"
            >
              {messages.map((message) => (
                <Bubble
                  key={message.id}
                  message={message}
                  palette={palette}
                  onOpenArticle={onOpenArticle}
                />
              ))}
              {busy ? (
                <View
                  style={[
                    styles.busyBubble,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>正在处理…</Text>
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
                  onPress={() => send(item)}
                  style={({ pressed }) => [
                    styles.quickChip,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                >
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>{item}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View
              style={[
                styles.inputBar,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="问点什么，或直接发 RSS 地址"
                placeholderTextColor={palette.textFaint}
                style={[styles.input, { color: palette.text }]}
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
              只操作 Drift 内部数据，不会像 Mika 那样通过无障碍控制其他 App
            </Text>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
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
  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '90%',
        gap: 6,
      }}
    >
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isUser ? palette.accent : palette.surface,
            borderBottomRightRadius: isUser ? 5 : radius.lg,
            borderBottomLeftRadius: isUser ? radius.lg : 5,
          },
        ]}
      >
        <Text
          style={{
            color: isUser ? palette.accentText : palette.text,
            fontSize: 13,
            lineHeight: 20,
          }}
        >
          {message.text}
        </Text>
      </View>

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
  mark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messages: {
    flex: 1,
  },
  bubble: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.lg,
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
    flexShrink: 0,
    maxHeight: 42,
  },
  quickRow: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    alignItems: 'center',
  },
  quickChip: {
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
    paddingLeft: space.md,
    paddingRight: 4,
    height: 46,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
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