<div align="center">

<p align="center">
  <img src="assets/icon.png" alt="Drift" width="88" height="88" />
</p>

# Drift

**简体中文** | [English](./README.en.md)

**Drift is your personal RSS reader — feed first, AI makes sense of it.**

Drift 是一款基于 **Expo / React Native** 的跨平台 RSS 阅读器：把「信息源选择权」交还给你，再用 AI 帮你从噪音里筛出真正关心的内容。支持 iOS / Android / Web，内置多厂商 AI 聚合、翻译、朗读、服务器驱动 UI 与一键自动化发布。

[![GitHub Stars](https://img.shields.io/github/stars/iQNRen/rss-reader?style=flat-square&color=ff7847)](https://github.com/iQNRen/rss-reader)
[![GitHub Forks](https://img.shields.io/github/forks/iQNRen/rss-reader?style=flat-square&color=ff7847)](https://github.com/iQNRen/rss-reader)
[![License](https://img.shields.io/badge/license-MIT-ff7847?style=flat-square)](LICENSE)
[![Release](https://img.shields.io/github/v/release/iQNRen/rss-reader?style=flat-square&color=ff7847)](https://github.com/iQNRen/rss-reader/releases)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-ff7847?style=flat-square)](https://github.com/iQNRen/rss-reader/pulls)
[![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS%20%7C%20Web-ff7847?style=flat-square)](https://github.com/iQNRen/rss-reader)

</div>

---

## 📈 Star History

<p align="center">
  <a href="https://star-history.com/#iQNRen/rss-reader&Date">
    <img src="https://api.star-history.com/svg?repos=iQNRen/rss-reader&type=Date" alt="Star History" width="640" />
  </a>
</p>

---

## ✨ 特性

| | | |
|---|---|---|
| 📡 **订阅管理** — RSS / Atom 源增删、分类分组、未读计数 | 📰 **时间线** — 下拉刷新、滚动懒加载、分类 / 未读筛选、搜索 | 📖 **文章阅读** — 正文内嵌图片、长按笔记、星标收藏、阅读原文 |
| 🌐 **翻译与朗读** — MyMemory 中英对照、expo-speech / SpeechSynthesis 朗读 | 🤖 **AI 聚合** — DeepSeek / 智谱 GLM / Moonshot / 硅基流动 / OpenAI / 自定义端点 | 🎨 **服务器驱动 UI** — 运行时远程配置（品牌色 / 品牌名 / 功能开关），失败回退本地缓存 |
| 📊 **监控** — JS 崩溃捕获、APM 埋点、日志批量上报（队列上限 200） | 🔄 **更新** — `expo-updates` OTA 热更新，启动检查、更新提示 | 📦 **同步** — WebDAV / OPML 导入导出 |
| 🌍 **国际化** — 内置中英双语（zh 唯一真相源，en 全覆盖） | ⚡ **自动化发布** — push 即出 APK + OTA + GitHub Release | 🛡️ **隐私优先** — 本地存储，数据默认不出设备 |

## 📱 支持的平台

| Android | iOS | Web |
|:---:|:---:|:---:|
| ✅ APK 直装 / OTA | ✅ 支持 | ✅ 浏览器运行 |

## 🧱 技术栈

| 层 | 技术 |
|---|---|
| 框架 | Expo SDK 58 · React Native 0.88 |
| UI | React 19 · 自建组件 + 轻量样式系统 |
| 语言 | TypeScript（严格模式） |
| 状态 | React Context + 自建 store（AsyncStorage 持久化） |
| 更新 | expo-updates · EAS Build |
| 发布 | GitHub Actions（OTA + APK + Release） |

## 🚀 快速开始

```bash
# 安装依赖
npm ci

# 启动开发服务器
npx expo start          # iOS / Android / Web
npx expo start --web    # 仅 Web

# 类型检查
npm run typecheck       # npx tsc --noEmit
```

## 📱 构建 APK

云端构建（EAS，推荐）：

```bash
npx eas login                                       # 首次登录
npx eas init                                        # 首次关联项目（写入 projectId）
npx eas build --platform android --profile production
```

> APK 由 EAS 云端签名（首次自动生成 keystore），无需本地 keystore。

## 🔄 发布链路

两条流水线，互不阻塞：

**日常热更新**（`.github/workflows/ota.yml`）— 每次 `push master` 且改动命中 `src/**`、`app.json` 等白名单时触发。只跑 `npm ci` + `typecheck` + `eas update` 发布 OTA 到 `production` 分支（约 2 分钟），**不重复构建 APK**。

**完整发布**（`.github/workflows/release.yml`）— 打 `v*` tag（如 `git tag v1.0.0 && git push --tags`）或手动触发：

1. `npm ci` + `typecheck`
2. `eas update` → 发布 OTA 热更新到 `production` 分支
3. `eas build` → 云端构建 Android APK（production profile，`buildType=apk`）
4. 下载 APK → 上传 Actions artifact + 发布到 **GitHub Releases**

> 两条流水线均带 `concurrency`（同组新触发自动取消排队旧构建），避免连续提交互抢 EAS 队列拖慢构建。

**用户获取更新：**

- 已安装用户：打开 App 自动 OTA 热更新（无需重装）
- 新用户：Releases 页面下载 APK 安装（需允许「安装未知来源」）

**CI 前置（一次性，均已就位）：**

- GitHub Secret：`EXPO_TOKEN`（EAS 认证）
- `app.json` → `extra.eas.projectId` + `owner`（EAS 项目关联）
- `release.yml` / `ota.yml` 使用 Node 22（eas-cli 27 依赖 `node>=22`）

## 📁 目录结构

```
rss-reader/
├── App.tsx                 # 入口，启动监控 / OTA 检查 / 远程配置
├── app.json                # Expo 配置（projectId / owner / runtimeVersion）
├── eas.json                # EAS 构建配置（production apk）
├── src/
│   ├── components/         # UI 组件（ActionSheet / AddFeedModal / 监控弹层 …）
│   ├── screens/            # 页面（Timeline / Feeds / Saved / Settings / About / AiSettings …）
│   ├── lib/                # 逻辑（ai / monitoring / updates / remoteConfig / i18n / webdav …）
│   ├── store.tsx           # 全局状态（Context + AsyncStorage 持久化）
│   └── types.ts            # 类型定义
└── .github/workflows/      # 发布流水线（OTA + APK + Release）
```

## 📄 License

[MIT](LICENSE) — 基于 Expo 模板，功能代码归项目方所有。
