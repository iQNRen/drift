import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddFeedModal } from './src/components/AddFeedModal';
import { TabBar, type TabKey } from './src/components/TabBar';
import { ArticleScreen } from './src/screens/ArticleScreen';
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
  const { palette, isDark, articles, toggleRead, ready } = useStore();
  const [tab, setTab] = useState<TabKey>('timeline');
  const [articleId, setArticleId] = useState<string | null>(null);
  const [addVisible, setAddVisible] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!articleId) return;
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setArticleId(null);
      return true;
    });
    return () => sub.remove();
  }, [articleId, fade]);

  const openArticle = useCallback(
    (id: string) => {
      const target = articles.find((a) => a.id === id);
      if (target && !target.read) toggleRead(id);
      setArticleId(id);
    },
    [articles, toggleRead]
  );

  const unread = articles.filter((a) => !a.read).length;

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: palette.bg }} />;
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {tab === 'timeline' ? (
        <TimelineScreen onOpenArticle={openArticle} onAddFeed={() => setAddVisible(true)} />
      ) : null}
      {tab === 'feeds' ? <FeedsScreen onAddFeed={() => setAddVisible(true)} /> : null}
      {tab === 'saved' ? (
        <SavedScreen onOpenArticle={openArticle} onGoTimeline={() => setTab('timeline')} />
      ) : null}
      {tab === 'settings' ? (
        <SettingsScreen onAddFeed={() => setAddVisible(true)} />
      ) : null}

      <TabBar active={tab} onChange={setTab} badges={{ timeline: unread }} />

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
          <ArticleScreen articleId={articleId} onClose={() => setArticleId(null)} />
        </Animated.View>
      ) : null}

      <AddFeedModal
        visible={addVisible}
        onClose={() => setAddVisible(false)}
        onAdded={() => setTab('timeline')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});