<div align="center">

<p align="center">
  <img src="assets/icon.png" alt="Drift" width="88" height="88" />
</p>

# Drift

[简体中文](./README.md) | **English**

**Drift is your personal RSS reader — feed first, AI makes sense of it.**

A cross-platform RSS reader built with **Expo / React Native**. It hands the source-selection power back to you, then uses AI to filter the noise and surface what actually matters. Runs on iOS / Android / Web, with multi-provider AI aggregation, translation, text-to-speech, server-driven UI and one-click automated releases.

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

## ✨ Features

| | | |
|---|---|---|
| 📡 **Subscription** — add/remove RSS / Atom feeds, category grouping, unread counts | 📰 **Timeline** — pull-to-refresh, scroll lazy-load, category / unread filter, search | 📖 **Reader** — inline images, long-press notes, starring, open original |
| 🌐 **Translate & TTS** — MyMemory bilingual, expo-speech / SpeechSynthesis | 🤖 **AI aggregation** — DeepSeek / Zhipu GLM / Moonshot / SiliconFlow / OpenAI / custom endpoint | 🎨 **Server-driven UI** — runtime remote config (brand color / name / feature flags), local cache fallback |
| 📊 **Monitoring** — JS crash capture, APM, batched log upload (queue cap 200) | 🔄 **Updates** — `expo-updates` OTA, startup check, update prompt | 📦 **Sync** — WebDAV / OPML import & export |
| 🌍 **i18n** — built-in Chinese & English (zh as source of truth, en fully covered) | ⚡ **Automated release** — tag triggers APK + OTA + GitHub Release | 🛡️ **Privacy-first** — local storage, data stays on device by default |

## 📱 Supported Platforms

| Android | iOS | Web |
|:---:|:---:|:---:|
| ✅ APK / OTA | ✅ Supported | ✅ Runs in browser |

## 🧱 Tech Stack

| Layer | Tech |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88 |
| UI | React 19 · custom components + lightweight style system |
| Language | TypeScript (strict) |
| State | React Context + custom store (AsyncStorage persistence) |
| Updates | expo-updates · EAS Build |
| Release | GitHub Actions (OTA + APK + Release) |

## 🚀 Quick Start

```bash
# Install dependencies
npm ci

# Start dev server
npx expo start          # iOS / Android / Web
npx expo start --web    # Web only

# Type check
npm run typecheck       # npx tsc --noEmit
```

## 📱 Build APK

Cloud build (EAS, recommended):

```bash
npx eas login                                       # first login
npx eas init                                        # first link project (writes projectId)
npx eas build --platform android --profile production
```

> APK is signed in the EAS cloud (auto-generated keystore on first build); no local keystore needed.

## 🔄 Release Pipeline

Two pipelines, non-blocking:

**Daily OTA** (`.github/workflows/ota.yml`) — triggered on `push master` when changes hit the `src/**`, `app.json` etc. allowlist. Only `npm ci` + `typecheck` + `eas update` to publish OTA to the `production` branch (~2 min); **does not rebuild the APK**.

**Full release** (`.github/workflows/release.yml`) — triggered by a `v*` tag (e.g. `git tag v1.0.0 && git push --tags`) or manually:

1. `npm ci` + `typecheck`
2. `eas update` → publish OTA to the `production` branch
3. `eas build` → cloud Android APK (production profile, `buildType=apk`)
4. Download APK → upload Actions artifact + publish to **GitHub Releases**

> Both pipelines use `concurrency` (new triggers cancel queued builds of the same group) to avoid slow builds from competing EAS queues.

**How users get updates:**

- Installed users: auto OTA on app open (no reinstall)
- New users: download the APK from the Releases page (allow "unknown sources")

**One-time CI setup (all in place):**

- GitHub Secret: `EXPO_TOKEN` (EAS auth)
- `app.json` → `extra.eas.projectId` + `owner` (EAS project link)
- `release.yml` / `ota.yml` use Node 22 (eas-cli 27 requires `node>=22`)

## 📁 Directory Structure

```
rss-reader/
├── App.tsx                 # entry, startup monitoring / OTA check / remote config
├── app.json                # Expo config (projectId / owner / runtimeVersion)
├── eas.json                # EAS build config (production apk)
├── src/
│   ├── components/         # UI components (ActionSheet / AddFeedModal / monitoring modals …)
│   ├── screens/            # screens (Timeline / Feeds / Saved / Settings / About / AiSettings …)
│   ├── lib/                # logic (ai / monitoring / updates / remoteConfig / i18n / webdav …)
│   ├── store.tsx           # global state (Context + AsyncStorage persistence)
│   └── types.ts            # type definitions
└── .github/workflows/      # release pipeline (OTA + APK + Release)
```

## 📄 License

[MIT](LICENSE) — based on the Expo template; feature code belongs to the project owner.
