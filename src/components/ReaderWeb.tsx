import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useI18n } from '../lib/i18n';
import { useStore } from '../store';
import { space } from '../theme';

/**
 * App 内阅读原文：全屏 Modal + WebView 加载文章链接。
 * 原生（iOS/Android）用 WebView 内嵌访问，避免跳外部浏览器。
 * Web 端由 ReaderWeb.web.tsx 占位（不 import react-native-webview，避免打包失败）。
 */
export function ReaderWeb({ url, onClose }: { url: string | null; onClose: () => void }) {
  const { palette } = useStore();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [reloadKey, setReloadKey] = useState(0);

  if (!url) return null;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
        <View style={[styles.header, { borderBottomColor: palette.border }]}>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="chevron-back" size={22} color={palette.text} />
          </Pressable>
          <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
            {t('article.webTitle')}
          </Text>
          <Pressable
            onPress={() => setReloadKey((n) => n + 1)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('article.webReload')}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="refresh" size={18} color={palette.text} />
          </Pressable>
        </View>
        <WebView
          key={reloadKey}
          source={{ uri: url }}
          style={styles.web}
          startInLoadingState
          originWhitelist={['*']}
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          javaScriptEnabled
          domStorageEnabled
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
  },
  web: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
