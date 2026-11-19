import React, { createElement } from 'react';
import type { Palette } from '../theme';

/**
 * Web 端媒体块：直接渲染原生 <video> / <iframe> DOM。
 * 不 import react-native-webview（无 web 入口，避免 web bundle 解析失败）。
 */
export function MediaBlock({
  kind,
  url,
  palette,
}: {
  kind: 'video' | 'iframe';
  url: string;
  palette: Palette;
}) {
  if (kind === 'video') {
    return createElement('video', {
      src: url,
      controls: true,
      playsInline: true,
      style: {
        width: '100%',
        aspectRatio: '16 / 9',
        borderRadius: 12,
        backgroundColor: palette.surfaceAlt,
        display: 'block',
      },
    });
  }
  return createElement('iframe', {
    src: url,
    title: 'video',
    allowFullScreen: true,
    allow: 'autoplay; encrypted-media; picture-in-picture',
    style: {
      width: '100%',
      height: 320,
      borderRadius: 12,
      border: 0,
      backgroundColor: palette.surfaceAlt,
      display: 'block',
    },
  });
}
