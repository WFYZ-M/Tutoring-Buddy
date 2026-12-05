# Changelog / 更新日志

All notable changes to **Tutoring Buddy** are documented in this file.

---

## [v1.2.0.1] - 2026-12-06

### 简体中文

本地优先的跨端一对一家教工作台，正式仓库迁移至 **WFYZ-M/Tutoring-Buddy**。

#### ✨ 新特性与升级
- **桌面专注舞台（Focus Stage）**：学生档案四象限工作台（档案与画像 / 教学与学情 / 收支记录 / 备注提醒）支持一键展开专注视图、`Esc` 逐级退出，以及拖拽互换象限顺序并持久化记忆。
- **34 套主题皮肤与双语缩放**：覆盖矿物双拼、撞色、高级灰磨砂、暖灯夜间与光学黑曜石等 34 套配色，支持 85%～125% 界面缩放及简体中文 / English 一键切换。
- **桌面小宠 BuddyCompanion**：支持小乌龟 / 小猪 / 双宠陪伴模式，随记账、归档、组卷、AI 思考等动作触发互动，夜间或闲置自动打盹（可在设置中关闭）。
- **多端云同步（WebDAV + Supabase）**：支持坚果云 / 标准 WebDAV 与 Supabase（附 [`supabase/schema.sql`](./supabase/schema.sql) 与行级安全 RLS）；按 `sync_uuid` 与更新时间增量合并，删除采用软删除墓碑传播，冲突自动保留备份副本；断网时 100% 保持本地离线可用。
- **本地备份与恢复**：在「设置 → 数据与隐私」支持一键导出脱敏业务快照（`.json`，不含任何 API Key 与同步凭据）与智能合并导入。
- **Android（Capacitor）与 iPhone（PWA）**：同一套界面支持移动端安全区、44px 触控热区、底部导航栏与 Safari 添加主屏幕离线访问。
- **GitHub Releases 更新提醒**：启动后静默检查一次新版本（可关闭），顶栏显示轻量新版徽章，支持前往下载或忽略当前版本；支持 3 段与 4 段版本号比较。

#### 🤖 AI 模型支持
- 基于标准 **OpenAI 兼容接口（Chat Completions API）**，内置 DeepSeek、OpenAI GPT、Google Gemini、通义千问 Qwen、Moonshot Kimi 一键预设，也可手动接入任意 OpenAI 兼容模型服务并保存多套配置。
- 所有 API Key 仅存储在本地，绝不写入导出备份或上传云端同步。

#### 🔒 隐私与安全
- 业务数据默认存储在本地 `TutorDesk/` 目录，断网环境下完整可用。
- WebDAV 密码与 Supabase Key 通过系统 `safeStorage` 加密后保存在本机。

#### 📦 下载与运行（Windows）
- `TutoringBuddy_v1.2.0.1_Portable_x64.exe`：64 位 Windows 10 / 11 单文件便携版，请放置到固定目录（如 `D:\TutoringBuddy\`）后双击运行。
- 本版本未进行商业代码签名，若出现「Windows 已保护你的电脑」提示，点击「更多信息 → 仍要运行」即可。

---

### English

A local-first, cross-platform workspace for independent one-on-one tutors — now published at **WFYZ-M/Tutoring-Buddy**.

#### ✨ What's New
- **Desktop Focus Stage**: Expand any quadrant of the student workspace (Profile & Persona / Teaching & Progress / Ledger / Reminders) into a focused view, press `Esc` to step back, and drag quadrant headers to reorder and persist your layout.
- **34 Themes & Bilingual UI**: 34 carefully tuned themes with 85%–125% UI zoom and full Simplified Chinese / English switching.
- **BuddyCompanion Desktop Pet**: Choose turtle, piggy, or duo mode with contextual reactions for bookkeeping, archiving, paper generation, and AI tasks (can be disabled in Settings).
- **Multi-Device Sync (WebDAV & Supabase)**: Supports Nutstore / standard WebDAV and Supabase (with included [`supabase/schema.sql`](./supabase/schema.sql) and strict RLS). Incremental merges use `sync_uuid` and update timestamps with soft-delete tombstones, automatic conflict backup copies, and full offline resilience.
- **Local Backup & Restore**: Export a secret-free `.json` snapshot and smart-merge it back without overwriting newer local records.
- **Android (Capacitor) & iPhone (PWA)**: Safe-area insets, 44px touch targets, mobile bottom navigation, and offline-capable Safari PWA support.
- **GitHub Releases Update Checker**: Silent startup check (toggleable) with a lightweight title-bar update badge, release summary, Download link, and Ignore option (supports 3-segment and 4-segment versions).

#### 🤖 AI Models
- Uses the standard **OpenAI-compatible Chat Completions API** with presets for DeepSeek, OpenAI GPT, Google Gemini, Alibaba Qwen, and Moonshot Kimi, plus custom OpenAI-compatible endpoints and multi-profile switching.
- API keys remain strictly local and are excluded from backups and cloud sync.

#### 🔒 Privacy & Security
- Local-first `TutorDesk/` storage keeps all core workflows operational offline.
- WebDAV passwords and Supabase keys are encrypted on-device with OS secure storage (`safeStorage`).

#### 📦 Download (Windows)
- `TutoringBuddy_v1.2.0.1_Portable_x64.exe`: Single-file portable build for 64-bit Windows 10 / 11. Place it in a dedicated folder (e.g., `D:\TutoringBuddy\`) before launching.
- Un-signed personal open-source build: if SmartScreen prompts, select **More info → Run anyway**.

---

## [v1.1.0] - 2026-12-04

- 四角中心锚定学生档案工作台、64px 可折叠侧栏、随手记 `student_quick_notes`、线上/线下授课模式与高中选科智能显隐、22 套主题、中英双语切换与本地打包优化。

## [v1.0.1] - 2026-12-03

- 错题与公共资料库编辑/删除增强、备课编辑器附件上传、Windows 单文件便携版打包脚本与启动窗口聚焦优化。
