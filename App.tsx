import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddFeedModal } from './src/components/AddFeedModal';
import { TabBar, type TabKey } from './src/components/TabBar';
import { Toast } from './src/components/Toast';
import { loadWebDavConfig, syncWithCloud } from './src/lib/webdav';
import { ArticleScreen } from './src/screens/ArticleScreen';
import { AgentScreen } from './src/screens/AgentScreen';
import { FeedsScreen } from './src/screens/FeedsScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TimelineScreen } from './src/screens/TimelineScreen';
import { StoreProvider, useStore } from './src/store';

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const {
    palette,
    isDark,
    articles,
    toggleRead,
    ready,
    getSnapshot,
    applyBackup,
    autoHideTabBar,
    showToast,
  } = useStore();
  const [tab, setTab] = useState<TabKey>('timeline');
  const [articleId, setArticleId] = useState<string | null>(null);
  const [addVisible, setAddVisible] = useState(false);
  const [agentVisible, setAgentVisible] = useState(false);
  const [tabBarHidden, setTabBarHidden] = useState(false);
  const [fade] = useState(() => new Animated.Value(0));
  const autoSyncRunning = useRef(false);
  const lastAutoSync = useRef(0);

  useEffect(() => {
    if (!articleId) return;
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [articleId, fade]);

  // 安卓返回键：先关文章浮层，再回到时间线，最后才是退出应用
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (articleId) {
        setArticleId(null);
        return true;
      }
      if (tab !== 'timeline') {
        setTab('timeline');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [articleId, tab]);

  // 标签栏隐藏状态由各屏幕的滚动方向上报（hidden={autoHideTabBar && tabBarHidden} 已推导）
  const handleTabBarVisibility = useCallback((hidden: boolean) => {
    setTabBarHidden((prev) => (prev === hidden ? prev : hidden));
  }, []);

  const openArticle = useCallback(
    (id: string) => {
      const target = articles.find((a) => a.id === id);
      if (target && !target.read) toggleRead(id);
      setArticleId(id);
    },
    [articles, toggleRead]
  );

  const unread = articles.filter((a) => !a.read).length;

  const runAutoSync = useCallback(async () => {
    if (autoSyncRunning.current) return;
    if (Date.now() - lastAutoSync.current < 60_000) return;

    const config = await loadWebDavConfig().catch(() => null);
    if (!config || !config.autoSync || !config.baseUrl || !config.username) return;

    autoSyncRunning.current = true;
    lastAutoSync.current = Date.now();
    try {
      const outcome = await syncWithCloud(config, getSnapshot());
      if (outcome.newArticles + outcome.changedFlags + outcome.addedFeeds === 0) return;
      applyBackup(outcome.merged);
      const parts: string[] = [];
      if (outcome.newArticles > 0) parts.push(`${outcome.newArticles} 篇新文章`);
      if (outcome.addedFeeds > 0) parts.push(`${outcome.addedFeeds} 个订阅源`);
      if (outcome.changedFlags > 0) parts.push(`${outcome.changedFlags} 条阅读状态`);
      showToast(`云端已合并 ${parts.join('、')}`);
    } catch {
      // 自动同步失败时保持静默，避免启动时打扰
    } finally {
      autoSyncRunning.current = false;
    }
  }, [getSnapshot, applyBackup, showToast]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(runAutoSync, 1600);
    return () => clearTimeout(timer);
  }, [ready, runAutoSync]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') runAutoSync();
    });
    return () => subscription.remove();
  }, [runAutoSync]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: palette.bg }} />;
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {tab === 'timeline' ? (
        <TimelineScreen
          onOpenArticle={openArticle}
          onAddFeed={() => setAddVisible(true)}
          onOpenAgent={() => setAgentVisible(true)}
          onTabBarVisibility={handleTabBarVisibility}
        />
      ) : null}
      {tab === 'feeds' ? (
        <FeedsScreen
          onAddFeed={() => setAddVisible(true)}
          onTabBarVisibility={handleTabBarVisibility}
        />
      ) : null}
      {tab === 'saved' ? (
        <SavedScreen
          onOpenArticle={openArticle}
          onGoTimeline={() => setTab('timeline')}
          onTabBarVisibility={handleTabBarVisibility}
        />
      ) : null}
      {tab === 'settings' ? (
        <SettingsScreen onAddFeed={() => setAddVisible(true)} />
      ) : null}

      <TabBar
        active={tab}
        onChange={setTab}
        badges={{ timeline: unread }}
        hidden={autoHideTabBar && tabBarHidden}
      />

      {articleId ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: fade,
              transform: [
                {
                  translateY: fade.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {/* key=articleId：换文章时整个重挂，翻译/朗读状态天然复位 */}
          <ArticleScreen
            key={articleId}
            articleId={articleId}
            onClose={() => setArticleId(null)}
          />
        </Animated.View>
      ) : null}

      <AddFeedModal
        visible={addVisible}
        onClose={() => setAddVisible(false)}
        onAdded={() => setTab('timeline')}
      />

      <AgentScreen
        visible={agentVisible}
        onClose={() => setAgentVisible(false)}
        onOpenArticle={(id) => {
          setAgentVisible(false);
          openArticle(id);
        }}
      />

      <Toast />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});