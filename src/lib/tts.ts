import { Platform } from 'react-native';
import * as Speech from 'expo-speech';

/**
 * 朗读封装：原生走 expo-speech（Expo Go 内置），web 走浏览器 SpeechSynthesis。
 * web 端 Chrome 对超长 utterance 会截断，按句子切块排队播放。
 */

export type ReadingLang = 'zh-CN' | 'en-US' | 'ja-JP' | 'ko-KR';

export function detectReadingLang(text: string): ReadingLang {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja-JP';
  if (/[\uac00-\ud7af]/.test(text)) return 'ko-KR';
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
  return cjk > latin ? 'zh-CN' : 'en-US';
}

function chunkForSpeech(text: string, limit = 200): string[] {
  const out: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    const sentences = paragraph
      .split(/(?<=[。！？!?．.])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    let current = '';
    for (const sentence of sentences) {
      if ((current ? `${current} ${sentence}` : sentence).length > limit) {
        if (current) out.push(current);
        current = sentence;
      } else {
        current = current ? `${current} ${sentence}` : sentence;
      }
    }
    if (current) out.push(current);
    else if (paragraph.trim()) out.push(paragraph.trim());
  }
  return out;
}

let webQueue: string[] = [];
let webGeneration = 0;

function speakWeb(text: string, lang: ReadingLang, rate: number, onDone: () => void) {
  const generation = ++webGeneration;
  webQueue = chunkForSpeech(text);
  const speakNext = () => {
    if (generation !== webGeneration) return;
    const chunk = webQueue.shift();
    if (!chunk) {
      onDone();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.onend = () => speakNext();
    utterance.onerror = () => {
      if (generation === webGeneration) {
        webGeneration += 1;
        onDone();
      }
    };
    window.speechSynthesis.speak(utterance);
  };
  speakNext();
}

export function startSpeaking(
  text: string,
  opts?: { rate?: number; onDone?: () => void }
): void {
  stopSpeaking();
  const lang = detectReadingLang(text);
  const rate = opts?.rate ?? 1;
  const finished = () => opts?.onDone?.();
  if (Platform.OS === 'web') {
    speakWeb(text, lang, rate, finished);
  } else {
    Speech.speak(text, {
      language: lang,
      rate,
      pitch: 1,
      onDone: finished,
      onStopped: finished,
      onError: finished,
    });
  }
}

export function stopSpeaking(): void {
  webGeneration += 1;
  webQueue = [];
  if (Platform.OS === 'web') {
    window.speechSynthesis?.cancel();
  } else {
    Speech.stop();
  }
}
