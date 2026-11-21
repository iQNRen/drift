import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';

/**
 * 全局错误边界：任意渲染异常时给出友好兜底与重试入口，而不是整屏白屏。
 * 包在 StoreProvider 内部（可用主题色），Root 组件整个被它包住。
 */

type State = { error: Error | null };

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(): void {
    // 本地优先，无上报服务器；留空仅为扩展点
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <ErrorFallback
        message={error.message}
        onRetry={() => this.setState({ error: null })}
      />
    );
  }
}

/** 独立函数组件：可以用 useStore 拿主题 */
function ErrorFallback({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { palette } = useStore();
  return (
    <View style={[styles.wrap, { backgroundColor: palette.bg }]}>
      <Ionicons name="bug-outline" size={30} color={palette.textFaint} />
      <Text style={[styles.title, { color: palette.text }]}>界面出了点问题</Text>
      <Text numberOfLines={4} style={[styles.desc, { color: palette.textMuted }]}>
        {message}
      </Text>
      <Pressable
        onPress={onRetry}
        style={({ pressed }) => [
          styles.btn,
          { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Text style={{ color: palette.accentText, fontSize: 13, fontWeight: '700' }}>
          重试
        </Text>
      </Pressable>
      {Platform.OS === 'web' ? (
        <Pressable
          onPress={() => window.location.reload()}
          style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            重新加载应用
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 32,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  desc: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  btn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    marginTop: 4,
  },
});
