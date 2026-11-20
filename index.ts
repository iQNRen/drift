import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

import App from './App';

// Web 端：浏览器默认会给聚焦的 input/textarea 画一圈 outline（RN Web 不处理），
// 表现为输入框聚焦时的彩色粗边框。这里全局去掉，只保留组件自身边框。
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent =
    'input:focus, textarea:focus, [role="textbox"]:focus { outline: none !important; box-shadow: none !important; }';
  document.head.appendChild(style);
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
