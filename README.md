# Drift — RSS 阅读器

Drift 是一款基于 **Expo / React Native** 的跨平台 RSS 阅读器，主打「轻量、可离线、可扩展」。支持 iOS / Android / Web，内置 AI 聚合、翻译、朗读、服务器驱动 UI 与自动化发布。

## ✨ 功能

- **订阅管理**：RSS/Atom 源添加、删除、分类分组、未读计数
- **时间线**：下拉刷新、滚动懒加载、分类/未读筛选、搜索
- **文章阅读**：正文内嵌图片、长按笔记、星标收藏、阅读原文
- **翻译与朗读**：MyMemory 翻译（中英对照）、expo-speech / SpeechSynthesis 朗读
- **AI 接入**：DeepSeek / 智谱 GLM / Moonshot / 硅基流动 / OpenAI / 自定义端点
- **服务器驱动 UI**：运行时远程配置（品牌色 / 品牌名 / 功能开关），失败回退本地缓存
- **监控**：JS 崩溃捕获、APM 埋点、日志批量上报（队列上限 200）
- **更新**：`expo-updates` OTA 热更新，启动检查、可提示更新
- **同步**：WebDAV / OPML 导入导出
- **国际化**：内置中英双语（zh 唯一真相源，en 全覆盖）

## 🧱 技术栈

| 层 | 技术 |
|---|---|
| 框架 | Expo SDK 58 · React Native 0.88 |
| UI | React 19 · 自建组件 + 轻量样式系统 |
| 语言 | TypeScript（严格模式） |
| 状态 | React Context + 自建 store（AsyncStorage 持久化） |
| 更新 | expo-updates · EAS Build |
| 发布 | GitHub Actions（OTA + APK + Release） |

## 🚀 本地运行

```bash
npm ci
npx expo start          # 开发服务器
npx expo start --web    # Web 端
```

类型检查：

```bash
npm run typecheck       # npx tsc --noEmit
```

## 📱 构建 APK

云端构建（EAS，推荐）：

```bash
npx eas login                        # 首次登录
npx eas init                         # 首次关联项目（写入 projectId）
npx eas build --platform android --profile production
```

> APK 由 EAS 云端签名（首次自动生成 keystore），无需本地 keystore。

## 🔄 发布链路

每次 `push master`，GitHub Actions 自动执行（`.github/workflows/release.yml`）：

1. `npm ci` + `typecheck`
2. `eas update` → 发布 OTA 热更新到 `production` 分支
3. `eas build` → 云端构建 Android APK（production profile，`buildType=apk`）
4. 下载 APK → 上传 Actions artifact + 发布到 **GitHub Releases**

**用户获取更新：**

- 已安装用户：打开 App 自动 OTA 热更新（无需重装）
- 新用户：Releases 页面下载 APK 安装（需允许「安装未知来源」）

**CI 前置（一次性，均已就位）：**

- GitHub Secret：`EXPO_TOKEN`（EAS 认证）
- `app.json` → `extra.eas.projectId` + `owner`（EAS 项目关联）
- `release.yml` 使用 Node 22（eas-cli 27 依赖 `node>=22`）

## 🏷️ 版本

当前 `1.0.0`，包名 `com.drift.reader`，`runtimeVersion.policy: appVersion`（OTA 按版本号对齐）。
