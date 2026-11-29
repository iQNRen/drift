/**
 * Web 端占位：不渲染 App 内 WebView（无 web 入口），
 * 避免 web bundle 因 import react-native-webview 而解析失败。
 * 实际行为由 ArticleScreen 在 web 平台直接 Linking.openURL 处理。
 */
export function ReaderWeb(_props: { url: string | null; onClose: () => void }) {
  return null;
}
