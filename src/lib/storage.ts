import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState } from '../types';

const KEY = 'folo_rss_state_v1';
const MAX_ARTICLES = 600;

export async function loadState(): Promise<AppState | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.feeds) || !Array.isArray(parsed.articles)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveState(state: AppState): Promise<void> {
  try {
    const trimmed: AppState = {
      ...state,
      articles: state.articles
        .slice()
        .sort((a, b) => b.publishedAt - a.publishedAt)
        .slice(0, MAX_ARTICLES),
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // 持久化失败不阻塞界面
  }
}

export async function clearState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}