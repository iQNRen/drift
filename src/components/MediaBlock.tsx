import React from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { radius } from '../theme';
import type { Palette } from '../theme';

/**
 * 原生（iOS/Android）媒体块：用 react-native-webview 渲染 HTML5 video 或 iframe 播放器。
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
  const html =
    kind === 'video'
      ? `<video src="${url}" controls playsinline style="width:100%;height:100%;object-fit:contain;background:#000"></video>`
      : `<iframe src="${url}" style="width:100%;height:100%;border:0" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>`;
  return (
    <WebView
      source={{ html }}
      style={[styles.mediaWeb, { backgroundColor: palette.surfaceAlt }]}
      originWhitelist={['*']}
      javaScriptEnabled
      allowsInlineMediaPlayback
      scrollEnabled={false}
    />
  );
}

const styles = StyleSheet.create({
  mediaWeb: {
    width: '100%',
    height: 300,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignSelf: 'center',
  },
});
