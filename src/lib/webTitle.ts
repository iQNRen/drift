/**
 * Web 端 tooltip：React Native Web 会把未知 DOM 属性透传到元素上，
 * 这里仅在 web 返回 title 属性（原生浏览器 hover 提示），移动端不生效。
 */
import { Platform } from 'react-native';

export function webTitle(label: string): any {
  return Platform.OS === 'web' ? { title: label } : {};
}
