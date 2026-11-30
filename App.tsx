import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { emitShortcut } from './src/lib/shortcuts';
import { AddFeedModal } from './src/components/AddFeedModal';
import { FeedTimelineSheet } from './src/components/FeedTimelineSheet';
import { TabBar, type TabKey } from './src/components/TabBar';
import { Toast } from './src/components/Toast';
import { I18nProvider, useI18n } from './src/lib/i18n';
import { loadWebDavConfig, syncWithCloud } from './src/lib/webdav';
import { applyUpdate, checkForUpdate } from './src/lib/updates';
import {
  flush,
  initMonitoring,
  loadMonitoringCfg,
  logEvent,
  restoreQueue,
} from './src/lib/monitoring';
import { fetchRemoteConfig, loadRemoteCfg } from './src/lib/remoteConfig';
import { ArticleScreen } from './src/screens/ArticleScreen';
import { AgentScreen } from './src/screens/AgentScreen';
import { DailyScreen } from './src/screens/DailyScreen';
import { FeedsScreen } from './src/screens/FeedsScreen';
import { MeScreen } from './src/screens/MeScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { TimelineScreen } from './src/screens/TimelineScreen';
import { StoreProvider, useStore } from './src/store';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { useWindowDimensions } from 'react-native';
import type { Feed } from './src/types';

export default function App() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <StoreProvider>
          <ErrorBoundary>
            <Root />
          </ErrorBoundary>
        </StoreProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const {
    palette,
    isDark,
    articles,
    feeds,
    markArticleRead,
    ready,
    getSnapshot,
    applyBackup,
    autoHideTabBar,
    refreshAll,
    showToast,
    applyRemoteConfig,
    maybeGenerateDaily,
    recordActiveMs,
    recordArticleRead,
    collections,
  } = useStore();
  const [tab, setTab] = useState<TabKey>('timeline');
  const [articleId, setArticleId] = useState<string | null>(null);
  const [addVisible, setAddVisible] = useState(false);
  const [agentVisible, setAgentVisible] = useState(false);
  const [dailyVisible, setDailyVisible] = useState(false);
  const [tabBarHidden, setTabBarHidden] = useState(false);
  const [feedTimelineId, setFeedTimelineId] = useState<string | null>(null);
  const [collectionTimelineId, setCollectionTimelineId] = useState<string | null>(null);
  // 订阅源文章流浮层：点击订阅源直接打开（不切 tab、不丢标签栏）
  const [feedSheet, setFeedSheet] = useState<Feed | null>(null);
  const [fade] = useState(() => new Animated.Value(0));
  const autoSyncRunning = useRef(false);
  const lastAutoSync = useRef(0);
  const updatePromptedRef = useRef(false);
  // eslint-disable-next-line react-hooks/purity
  const appStartRef = useRef(Date.now());
  const { t } = useI18n();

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

  // 切换标签时重置标签栏隐藏态（滚动页面可能把它藏了）
  const handleTabChange = useCallback((key: TabKey) => {
    setTab(key);
    setTabBarHidden(false);
  }, []);

  // web 端快捷键：1-4 切换标签，R 刷新，/ 打开搜索，J/K 滚动时间线，A 全部标为已读（时间线里再确认）
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= '1' && e.key <= '4') {
        const tabs: TabKey[] = ['timeline', 'feeds', 'saved', 'me'];
        handleTabChange(tabs[Number(e.key) - 1]);
        return;
      }
      switch (e.key.toLowerCase()) {
        case 'r':
          refreshAll();
          break;
        case '/':
          e.preventDefault();
          emitShortcut('search');
          break;
        case 'j':
          emitShortcut('timeline:next');
          break;
        case 'k':
          emitShortcut('timeline:prev');
          break;
        case 'a':
          emitShortcut('markAllRead');
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [refreshAll, handleTabChange]);

  const openArticle = useCallback(
    (id: string) => {
      const target = articles.find((a) => a.id === id);
      // 打开即置已读并记录 readAt（幂等，供用户画像/协同过滤时间加权）
      if (target) markArticleRead(id);
      logEvent('article_open', { id });
      recordArticleRead();
      setArticleId(id);
    },
    [articles, markArticleRead, recordArticleRead]
  );

  const unread = articles.filter((a) => !a.read).length;
  // 宽屏（≥1024）：文章在右栏打开，列表保持可见
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const feedTimeline = feeds.find((f) => f.id === feedTimelineId);
  // 点击订阅源：在当前视图打开该源文章流浮层，不切换底部 tab
  const openFeedSheet = useCallback(
    (feedId: string) => {
      const f = feeds.find((x) => x.id === feedId);
      if (f) setFeedSheet(f);
    },
    [feeds]
  );
  const collectionTimeline = collections.find((c) => c.id === collectionTimelineId);
  const openCollectionTimeline = useCallback(
    (collectionId: string) => {
      setCollectionTimelineId(collectionId);
      setFeedTimelineId(null);
      // 用 handleTabChange 切 tab，重置标签栏隐藏态（避免跳转后标签栏丢失）
      handleTabChange('timeline');
    },
    [handleTabChange]
  );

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

  // web 端：鼠标点击自定义按钮（tabindex div）时 Chrome 会画一圈自适应描边，非常丑。
  // 这里关掉鼠标路径的描边，键盘导航保留主题色描边（无障碍不受影响）。
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    style.textContent = `
      [role="button"]:focus:not(:focus-visible),
      [role="tab"]:focus:not(:focus-visible),
      [role="switch"]:focus:not(:focus-visible),
      div[tabindex]:focus:not(:focus-visible) { outline: none; }
      [role="button"]:focus-visible,
      [role="tab"]:focus-visible,
      [role="switch"]:focus-visible,
      div[tabindex]:focus-visible {
        outline: 2px solid ${palette.accent}66;
        outline-offset: 2px;
      }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [palette.accent]);

  // 启动补生成今日日报（app 打开时，若今天未生成且当天有新文章）
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(async () => {
      try {
        const report = await maybeGenerateDaily();
        if (report) showToast(`今日日报已生成：${report.title}`);
      } catch {
        // 生成失败静默，用户可在「日报」页手动生成
      }
    }, 2600);
    return () => clearTimeout(timer);
  }, [ready, maybeGenerateDaily, showToast]);

  // 启动：加载监控配置 + 恢复队列 + 安装崩溃处理器 + 首屏埋点
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadMonitoringCfg();
      await restoreQueue();
      initMonitoring();
      flush();
      // 服务器驱动 UI：启动拉取远程配置并应用（颜色/品牌/功能）
      await loadRemoteCfg();
      const remote = await fetchRemoteConfig();
      if (!cancelled && remote) applyRemoteConfig(remote);
      if (!cancelled) {
        logEvent('app_launch', { durationMs: Date.now() - appStartRef.current });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyRemoteConfig]);

  // 启动后检查 OTA 热更新：发现新版本则提示（无需重新安装 APK）
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(async () => {
      if (updatePromptedRef.current) return;
      const res = await checkForUpdate();
      if (res.status !== 'available') return;
      updatePromptedRef.current = true;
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
    }, 2500);
    return () => clearTimeout(timer);
  }, [ready, t]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') runAutoSync();
    });
    return () => subscription.remove();
  }, [runAutoSync]);

  // 使用时长统计：前台每 30s 记 30s（后台/切走不计），供「使用统计」页聚合
  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      if (AppState.currentState === 'active') recordActiveMs(30_000);
    };
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [ready, recordActiveMs]);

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
          onOpenDaily={() => setDailyVisible(true)}
          onTabBarVisibility={handleTabBarVisibility}
          feedFocus={feedTimeline ? { id: feedTimeline.id, title: feedTimeline.title } : null}
          onCloseFeedFocus={() => setFeedTimelineId(null)}
          collectionFocus={
            collectionTimeline
              ? { id: collectionTimeline.id, title: collectionTimeline.name }
              : null
          }
          onCloseCollectionFocus={() => setCollectionTimelineId(null)}
        />
      ) : null}
      {tab === 'feeds' ? (
        <FeedsScreen
          onAddFeed={() => setAddVisible(true)}
          onOpenFeed={openFeedSheet}
          onOpenCollection={openCollectionTimeline}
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
      {tab === 'me' ? (
        <MeScreen
          onAddFeed={() => setAddVisible(true)}
          onTabBarVisibility={handleTabBarVisibility}
        />
      ) : null}

      <TabBar
        active={tab}
        onChange={handleTabChange}
        badges={{ timeline: unread }}
        hidden={autoHideTabBar && tabBarHidden}
      />

      {/* 订阅源文章流浮层：点击订阅源直接打开（覆盖标签栏），不切换底部 tab */}
      {feedSheet ? (
        <FeedTimelineSheet
          feed={feedSheet}
          onClose={() => setFeedSheet(null)}
          onOpenArticle={openArticle}
        />
      ) : null}

      {/* AI 每日日报：全屏覆盖（TabBar 之上），展示当日按源更新汇总 */}
      {dailyVisible ? <DailyScreen visible onClose={() => setDailyVisible(false)} /> : null}

      {articleId ? (
        wide ? (
          <View style={[styles.articlePane, { borderLeftColor: palette.border }]}>
            <ArticleScreen
              key={articleId}
              articleId={articleId}
              onClose={() => setArticleId(null)}
            />
          </View>
        ) : (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                // 高于订阅源浮层（zIndex 30），点开文章时盖在浮层之上
                zIndex: 40,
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
        )
      ) : null}

      {/* 添加订阅源：成功后停留在当前标签页，不再强制跳到首页 */}
      <AddFeedModal
        visible={addVisible}
        onClose={() => setAddVisible(false)}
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
  articlePane: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '56%',
    borderLeftWidth: StyleSheet.hairlineWidth,
    // 高于订阅源浮层（zIndex 30），点开文章时盖在浮层之上
    zIndex: 40,
  },
});