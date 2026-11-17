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
  bg: '#FAF8F4',
  surface: '#FFFFFF',
  surfaceAlt: '#F1EEE7',
  text: '#191714',
  textMuted: '#7D776C',
  textFaint: '#B3AC9F',
  border: '#E9E4DA',
  accent: '#FF5A1F',
  accentSoft: '#FFE9DF',
  accentText: '#FFFFFF',
  danger: '#D93A32',
  shadow: 'rgba(25, 23, 20, 0.10)',
};

export const darkPalette: Palette = {
  bg: '#0D0D0F',
  surface: '#17171A',
  surfaceAlt: '#202025',
  text: '#F4F2ED',
  textMuted: '#918B81',
  textFaint: '#5C5852',
  border: '#27272C',
  accent: '#FF7A3D',
  accentSoft: '#2B1A11',
  accentText: '#1A0D06',
  danger: '#FF6B61',
  shadow: 'rgba(0, 0, 0, 0.45)',
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const typeScale = {
  hero: 34,
  title: 26,
  headline: 19,
  body: 15,
  caption: 12.5,
  micro: 11,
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