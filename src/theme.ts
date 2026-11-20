import type { ViewStyle } from 'react-native';
import type { ReaderFont } from './types';

export type ThemeMode = 'light' | 'dark' | 'system';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  textFaint: string;
  border: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  shadow: string;
};

export const lightPalette: Palette = {
  bg: '#F5F4F0',
  surface: '#FFFFFF',
  surfaceAlt: '#EEECE6',
  text: '#161513',
  textMuted: '#76736B',
  textFaint: '#A9A69C',
  border: '#E5E2DA',
  accent: '#FF5A1F',
  accentSoft: '#FFF0E7',
  accentText: '#FFFFFF',
  danger: '#D93A32',
  shadow: 'rgba(22, 21, 19, 0.07)',
};

export const darkPalette: Palette = {
  bg: '#0B0B0C',
  surface: '#151517',
  surfaceAlt: '#1E1E21',
  text: '#F3F2ED',
  textMuted: '#8D8A82',
  textFaint: '#56544E',
  border: '#232326',
  accent: '#FF7A3D',
  accentSoft: '#2A1A11',
  accentText: '#1A0D06',
  danger: '#FF6B61',
  shadow: 'rgba(0, 0, 0, 0.5)',
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const typeScale = {
  hero: 27,
  title: 22,
  headline: 17,
  body: 15,
  caption: 12.5,
  micro: 11,
};

export const readerFontSizes: Record<ReaderFont, { body: number; line: number }> = {
  small: { body: 15, line: 25 },
  normal: { body: 16, line: 28 },
  large: { body: 18, line: 32 },
};

export const FEED_COLORS = [
  '#FF5A1F',
  '#2F6FEB',
  '#2FB344',
  '#8B5CF6',
  '#E5326B',
  '#0EA5A5',
  '#D97706',
  '#4B5563',
];

/** web 端 TextInput 聚焦时浏览器会叠一圈自适应描边，叠在容器边框上非常难看，统一去掉 */
export const noFocusRing = { outline: 'none' } as unknown as ViewStyle;

/** 自定义强调色上的文字：亮色底配深字，深色底配白字 */
export function accentTextOn(hex: string): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#161513' : '#FFFFFF';
}

/** 合法 hex 校验（6 位） */
export function isValidHex(hex: string | undefined | null): boolean {
  return !!hex && /^#[0-9a-fA-F]{6}$/.test(hex);
}