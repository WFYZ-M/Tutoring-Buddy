# Tutoring Buddy

> **v1.2.0.1** · 本地优先的跨端一对一家教工作台 · Local-first, cross-platform workspace for independent tutors

[![Release](https://img.shields.io/github/v/release/WFYZ-M/Tutoring-Buddy?include_prereleases)](https://github.com/WFYZ-M/Tutoring-Buddy/releases) [![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

[简体中文](#简体中文) · [English](#english)

---

## 简体中文

### 项目简介

Tutoring Buddy 是面向独立一对一家教老师的 **本地优先** 工作台，基于 Electron + electron-vite + React 19 + TypeScript + Tailwind CSS + Node 内置 `node:sqlite` 构建。学生档案、成绩曲线、排课课消、错题归档、备课教案、收支账本均保存在本机 `TutorDesk/` 目录中，断网亦可完整使用。

v1.2.0.1 主要能力：

- **桌面 Focus Stage 专注舞台**：学生档案四象限工作台（档案与画像 / 教学与学情 / 收支记录 / 备注提醒），点击象限进入专注舞台，`Esc` 逐级退出；象限可拖动调换位置并持久化记忆。
- **34 套主题皮肤**：矿物三色双拼、撞色、高级灰磨砂渐变、暖灯夜间、光学黑曜石等，配合 `85%～125%` 界面缩放与简体中文 / English 全界面切换；全局零硬编码色值。
- **桌面小宠 BuddyCompanion**：小乌龟 / 小猪 / 双宠三种陪伴模式，会随记账、归档、组卷、AI 思考等场景切换动作，可在设置中关闭。
- **WebDAV / Supabase 多端同步**：支持坚果云等标准 WebDAV 服务与 Supabase（行级安全 RLS）；同步凭据经系统 `safeStorage` 加密保存于本机，API Key 永不上传；基于 `sync_uuid` + 更新时间的增量合并与软删除，冲突时自动保留备份。
- **本地备份与恢复**：一键导出完整业务快照（`.json`，不含密钥），导入时智能合并，不覆盖较新的本地记录。
- **Android（Capacitor）与 iPhone（PWA）**：同一套界面适配移动端底部导航与 390×844 等小屏视口。
- **GitHub Releases 更新提醒**：启动后静默检查一次新版本（可关闭），顶栏显示新版徽章，可前往下载或忽略此版本；离线、超时、限流均静默处理。

详细操作手册：[docs/Tutoring_Buddy_使用说明.md](./docs/Tutoring_Buddy_%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.md) · 更新日志：[CHANGELOG.md](./CHANGELOG.md)

### 下载与安装（Windows）

前往 **[Releases 页面](https://github.com/WFYZ-M/Tutoring-Buddy/releases)** 下载最新版本（64 位 Windows 10 / 11）：

| 文件 | 说明 |
| --- | --- |
| `TutoringBuddy_v1.2.0.1_Portable_x64.exe` | 单文件便携版，放到固定文件夹（如 `D:\TutoringBuddy\`）双击即用 |
| `TutoringBuddy_v1.2.0.1_Windows_x64.zip`（如提供） | 免解压目录版，解压后运行 `Tutoring Buddy.exe` |

- 个人开发版本未附带商业数字签名，首次运行若出现「Windows 已保护你的电脑」，点击「更多信息 → 仍要运行」即可。
- 请勿直接在压缩包内双击运行，以免每次解压到临时目录导致数据无法保留。
- 数据默认保存在程序同级的 `TutorDesk/` 目录（可在「设置 → 数据与隐私」中迁移），整目录复制即可备份或换机。

### 使用说明

详细图文说明也可参阅 [`docs/Tutoring_Buddy_使用说明.md`](./docs/Tutoring_Buddy_%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.md)。

1. **首次启动与演示数据**：首次打开会自动生成 3 位脱敏演示学生（`S001 张小明` 等），方便直接体验全部功能；正式使用时可直接在左侧栏新建或删除学生（删除学生记录默认保留磁盘上的物理文件）。
2. **学生档案与 Focus Stage 专注舞台**：
   - 学生主页采用四象限布局：**档案与画像**、**教学与学情**（含成绩折线图、授课日历、薄弱分析、备课资料 4 个子标签）、**收支记录**、**备注提醒**。
   - 点击任意象限卡片即可放大进入专注舞台，按 `Esc` 逐级退出；拖拽象限标题栏的 `⋮⋮` 手柄可互换象限位置并自动保存。
   - 底部「随手记」抽屉支持随时记录 `课堂灵感 / 学生状态 / 家长反馈 / 随想`，与顶部「全部展开 / 全部收起」联动。
3. **排课课消与自动记账**：录入或完成课时时填写应收费用，系统会自动在收支账本生成对应收入流水；点击「设置 → 数据与隐私 → 财务隐私遮罩」可将金额显示为 `¥ ••••`，方便家长在旁时保护隐私。
4. **错题归档与组卷**：上传试卷/错题图片或文档到学生目录，可在「待攻克 → 巩固中 → 已掌握」间循环切换状态，勾选多道错题一键生成 Markdown 复习清单。
5. **公共资料库、备课编辑器与个人简历**：支持按分类管理通用真题讲义、左右分栏实时预览 Markdown 教案（支持拖入附件归档），以及一键复制脱敏纯文本家教简历。
6. **本地备份与恢复**：在「设置 → 数据与隐私」点击「导出本地备份」生成 `.json` 快照（不含 API Key 与同步凭据）；换机或恢复时点击「导入并智能合并」，按记录唯一 ID 与更新时间无损合并，不会覆盖更新的本地数据。
7. **外观、小宠与常用快捷键**：在「设置」中可切换 **34 套主题**、**85%～125% 缩放**、**简体中文 / English** 与 **BuddyCompanion 桌面小宠**（小乌龟 / 小猪 / 双宠 / 关闭）。常用快捷键：
   - `Ctrl + K`：聚焦全局搜索
   - `Ctrl + B`：收起 / 展开左侧导航栏
   - `Ctrl + =` / `Ctrl + -` / `Ctrl + 0`：放大 / 缩小 / 重置界面缩放
   - `Esc`：逐级退出专注舞台

### AI 模型配置

「AI 性格分析」与「AI 薄弱诊断报告」使用 **标准 OpenAI 兼容接口（OpenAI-Compatible Chat Completions API）**，由本机直接请求你所配置的模型服务。在「设置 → AI 模型接口」中可一键填充常用模型服务，也可保存多套配置随时切换：

| 模型服务 | Base URL | 模型示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI GPT | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Google Gemini（OpenAI 兼容端点） | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| 通义千问 Qwen（DashScope 兼容模式） | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| Moonshot Kimi | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |

- 任何遵循 OpenAI `/chat/completions` 协议的服务都可以手动填写 Base URL、模型名称与 API Key 接入；程序会在 Base URL 后自动拼接 `/chat/completions`。
- API Key 只保存在本机数据库中，不会写入备份文件，也不会参与云同步。
- 不配置 API Key 时，除 AI 生成外的全部本地功能均可正常使用。

### 多端同步

在「设置 → 云同步」中选择同步方式（默认「仅本机」）：

1. **坚果云 / WebDAV**：填写 WebDAV 服务地址、账号与 **应用密码**（坚果云需在「账户信息 → 安全选项」中生成第三方应用密码）以及远端目录（默认 `/TutorDeskSync`），点击「测试连接」后保存。
2. **Supabase**：
   1. 在 Supabase Dashboard 新建项目，打开 **SQL Editor**，粘贴并执行仓库中的 [`supabase/schema.sql`](./supabase/schema.sql)（建立业务表、RLS 策略与私有存储桶 `tutor-files`）。
   2. 在「Project Settings → API」复制 Project URL 与 anon key，填入应用设置；**切勿使用 `service_role` key**。
3. 同步按 `sync_uuid` 与更新时间增量合并，删除以软删除墓碑传播；离线时自动降级为本地模式，恢复网络后继续同步。

### 移动端

- **iPhone / iPad（PWA 在线免部署直接使用）**：用 Safari 打开在线版 **[https://wfyz-m.github.io/Tutoring-Buddy/](https://wfyz-m.github.io/Tutoring-Buddy/)**，点击底部「分享 → 添加到主屏幕」即可变成全屏 App；所有学生数据仅保存在你自己的手机浏览器本地（IndexedDB），断网也能打开使用。可通过「设置 → 数据与隐私」与电脑版用 `.json` 备份互导数据。
- **Android（PWA 免安装，或原生 APK）**：
  - **最简单**：用 Chrome / Edge 打开在线版 **[https://wfyz-m.github.io/Tutoring-Buddy/](https://wfyz-m.github.io/Tutoring-Buddy/)** → 右上角菜单 `⋮` →「安装应用 / 添加到主屏幕」，即可离线使用。
  - **原生 APK**：仓库已配置 GitHub Actions 云端自动构建（[`.github/workflows/build-android.yml`](./.github/workflows/build-android.yml)），可在仓库 **Actions → Build Android APK** 下载构建好的 `.apk` 产物；如需本地构建：
    ```bash
    pnpm mobile:build     # 构建前端并同步到 android/ 工程（npx cap sync）
    pnpm mobile:android   # 用 Android Studio 打开工程，连接设备后运行或打包 APK
    ```
    首次本地构建需先执行一次 `npx cap add android` 生成原生工程（`android/` 中的构建产物与 `local.properties` 已被 `.gitignore` 忽略）。

### 界面截图

截图统一存放在 [`docs/screenshots/`](./docs/screenshots/)。仓库只接收使用内置演示数据（如 `S001 张小明`）或已完全脱敏的截图，**严禁提交包含真实学生姓名、联系方式、成绩、收支或密钥的截图**。

### 开发与打包

环境要求：**Node.js ≥ 22.13**（使用内置 `node:sqlite`，推荐 Node 24+）与 **pnpm**。

```bash
pnpm install      # 安装依赖（postinstall 会自动准备 Electron 运行时）
pnpm dev          # 启动桌面端开发热更新
pnpm typecheck    # TypeScript 类型检查（tsc --noEmit）
pnpm build        # 生产构建（输出至 out/）
pnpm test         # 单元测试（数据库、同步引擎、更新检查）
pnpm smoke        # 真实 Electron 窗口冒烟验收
pnpm dist:win     # 打包 Windows 便携版与免解压目录版（输出至 release/）
```

### 目录结构

```text
Tutoring-Buddy/
├── build/                # 应用图标（默认小乌龟 icon.ico）
├── database/schema.sql   # 本地 SQLite 业务表结构
├── supabase/schema.sql   # Supabase 同步建表与 RLS 脚本
├── docs/                 # 使用说明与脱敏截图
├── scripts/              # Electron 准备、冒烟测试与 Windows 打包脚本
├── src/
│   ├── main/             # Electron 主进程（SQLite DAO、文件归档、AI 客户端、同步引擎、更新检查、IPC）
│   ├── preload/          # contextBridge 安全预加载桥
│   ├── shared/           # 前后端共享类型、主题元数据与 Web/移动端平台适配
│   └── renderer/         # React 19 界面、PWA manifest 与 Service Worker
└── tests/                # 单元测试
```

### 开源协议

本项目基于 [MIT License](./LICENSE) 开源。

### 致谢

本项目由 **Antigravity**、**Claude** 与 **Codex** 协同构建完成。

---

## English

### Overview

Tutoring Buddy is a **local-first** workspace for independent one-on-one tutors, built with Electron + electron-vite + React 19 + TypeScript + Tailwind CSS and Node's built-in `node:sqlite`. Student profiles, score trends, lesson schedules, mistake archives, lesson plans and the income ledger all live in a local `TutorDesk/` folder and keep working fully offline.

Highlights of v1.2.0.1:

- **Desktop Focus Stage** — a four-quadrant student workspace (Profile & Persona / Teaching & Progress / Ledger / Reminders). Open any quadrant into a focused stage, press `Esc` to step back, and drag quadrants to reorder them (the layout is remembered).
- **34 themes** — mineral duotones, contrast palettes, frosted greys, a warm night lamp and an optical obsidian theme, plus `85%–125%` UI scaling and a full Simplified Chinese / English switch. No hard-coded colours anywhere.
- **BuddyCompanion desktop pet** — a turtle, a piggy or both, reacting to bookkeeping, archiving, paper generation, AI thinking and more. Can be turned off in Settings.
- **WebDAV / Supabase sync** — Nutstore and any standard WebDAV server, or Supabase with row-level security. Sync credentials are encrypted on-device with the OS `safeStorage`; API keys are never uploaded. Incremental merges are keyed by `sync_uuid` and update time, deletions propagate as soft-delete tombstones and conflicts keep a backup copy.
- **Local backup & restore** — export a full business snapshot (`.json`, secrets excluded) and smart-merge it back without overwriting newer local records.
- **Android (Capacitor) & iPhone (PWA)** — the same UI with a mobile bottom navigation, tuned for small viewports such as 390×844.
- **GitHub Releases update reminder** — one silent check shortly after launch (can be disabled), a title-bar badge for new versions with Download / Ignore actions; offline, timeouts and rate limits fail quietly.

Full manual (Chinese): [docs/Tutoring_Buddy_使用说明.md](./docs/Tutoring_Buddy_%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.md) · Changelog: [CHANGELOG.md](./CHANGELOG.md)

### Download (Windows)

Grab the latest build from the **[Releases page](https://github.com/WFYZ-M/Tutoring-Buddy/releases)** (64-bit Windows 10 / 11):

| File | Description |
| --- | --- |
| `TutoringBuddy_v1.2.0.1_Portable_x64.exe` | Single-file portable build — put it in a fixed folder (e.g. `D:\TutoringBuddy\`) and run it |
| `TutoringBuddy_v1.2.0.1_Windows_x64.zip` (if provided) | Unpacked folder build — extract and run `Tutoring Buddy.exe` |

- Builds are not commercially code-signed. If SmartScreen shows "Windows protected your PC", choose **More info → Run anyway**.
- Do not launch the executable directly from inside a ZIP preview window; extract it to a fixed folder so `TutorDesk/` persists across launches.
- Data is stored in `TutorDesk/` next to the executable by default (relocatable under **Settings → Data & Privacy**); copy the folder to back up or move to a new PC.

### Usage Guide

1. **First Launch & Demo Data**: On first launch, 3 anonymised demo students (`S001 张小明`, etc.) are seeded so you can explore every view immediately. Add or remove students from the left sidebar at any time (deleting a student keeps physical files on disk).
2. **Student Workspace & Focus Stage**:
   - Each student profile uses a four-quadrant layout: **Profile & Persona**, **Teaching & Progress** (scores line chart, lesson calendar, weakness reports, materials), **Ledger**, and **Reminders**.
   - Click any quadrant to expand it into the Focus Stage and press `Esc` to step back; drag the `⋮⋮` header handle to reorder quadrants (persisted automatically).
   - Use the bottom **Quick Notes** drawer to jot down class ideas, student status, or parent feedback anytime.
3. **Scheduling & Auto-Ledger**: Recording a completed lesson with a fee automatically creates an income entry in the student's ledger. Toggle **Settings → Data & Privacy → Financial Privacy** to mask monetary amounts as `¥ ••••` when sharing your screen.
4. **Mistake Tracking & Review Sheets**: Archive test papers or mistake photos per student, cycle mastery status (`Unmastered → Reviewing → Mastered`), and select items to generate an editable Markdown review sheet.
5. **Library, Prep Editor & Resume**: Manage shared handouts by category, write split-pane Markdown lesson plans with drag-and-drop file attachments, and copy a formatted plain-text tutor resume in one click.
6. **Local Backup & Restore**: Under **Settings → Data & Privacy**, export a `.json` snapshot (API keys and sync credentials are always excluded) or import a backup with smart timestamp-based merging.
7. **Appearance, Buddy & Shortcuts**: Switch between **34 themes**, **85%–125% UI zoom**, **Simplified Chinese / English**, and **BuddyCompanion** modes under **Settings**. Shortcuts: `Ctrl+K` (global search), `Ctrl+B` (toggle sidebar), `Ctrl+=` / `-` / `0` (zoom), `Esc` (exit Focus Stage).

### AI model configuration

AI persona analysis and AI weakness reports use the **standard OpenAI-compatible Chat Completions API**, called directly from your machine to the model provider you configure. **Settings → AI API** offers one-click presets and supports multiple saved profiles:

| Provider | Base URL | Example model |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI GPT | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Google Gemini (OpenAI-compatible endpoint) | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| Alibaba Qwen (DashScope compatible mode) | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| Moonshot Kimi | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |

- Any service implementing the OpenAI `/chat/completions` protocol works: enter its Base URL, model name and API key manually; `/chat/completions` is appended automatically.
- API keys stay in the local database only — they are excluded from backups and never synced.
- Without an API key every non-AI feature still works.

### Multi-device sync

Pick a mode under **Settings → Cloud Sync** (default: **This device only**):

1. **Nutstore / WebDAV** — enter the WebDAV URL, account, an **app password** (Nutstore: Account → Security → third-party app passwords) and a remote folder (default `/TutorDeskSync`), then **Test connection** and save.
2. **Supabase**
   1. Create a project, open the **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql) from this repository (tables, RLS policies and the private `tutor-files` bucket).
   2. Copy the Project URL and anon key from **Project Settings → API** into the app. **Never use the `service_role` key.**
3. Sync merges incrementally by `sync_uuid` and update time, propagates deletions as soft-delete tombstones and degrades gracefully to local-only mode while offline.

### Mobile

- **iPhone / iPad (PWA — ready to use online)**: Open **[https://wfyz-m.github.io/Tutoring-Buddy/](https://wfyz-m.github.io/Tutoring-Buddy/)** in Safari and tap **Share → Add to Home Screen**. The service worker caches the app shell for offline use, and all data stays private in your own device's IndexedDB. Transfer data with the desktop app via `.json` backup export/import under **Settings → Data & Privacy**.
- **Android (PWA or Native APK)**:
  - **Easiest (PWA)**: Open **[https://wfyz-m.github.io/Tutoring-Buddy/](https://wfyz-m.github.io/Tutoring-Buddy/)** in Chrome / Edge and tap **Install app / Add to Home screen**.
  - **Native APK**: GitHub Actions ([`.github/workflows/build-android.yml`](./.github/workflows/build-android.yml)) builds an installable `.apk` artifact under **Actions → Build Android APK**. To build locally:
    ```bash
    pnpm mobile:build     # build the renderer and sync it into android/ (npx cap sync)
    pnpm mobile:android   # open the project in Android Studio to run or build an APK
    ```
    Run `npx cap add android` once locally to generate the native project (Android build outputs and `local.properties` are git-ignored).

### Screenshots

Screenshots live in [`docs/screenshots/`](./docs/screenshots/). Only screenshots taken with the built-in demo data (e.g. `S001 张小明`) or fully anonymised data are accepted — **never commit screenshots containing real student names, contacts, scores, finances or keys**.

### Development & packaging

Requirements: **Node.js ≥ 22.13** (built-in `node:sqlite`; Node 24+ recommended) and **pnpm**.

```bash
pnpm install      # install dependencies (postinstall prepares the Electron runtime)
pnpm dev          # desktop dev mode with hot reload
pnpm typecheck    # TypeScript check (tsc --noEmit)
pnpm build        # production build (out/)
pnpm test         # unit tests (database, sync engines, update checker)
pnpm smoke        # real Electron window smoke test
pnpm dist:win     # Windows portable + unpacked builds (release/)
```

### License

Released under the [MIT License](./LICENSE).

### Credits

Built collaboratively with **Antigravity**, **Claude**, and **Codex**.
