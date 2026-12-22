# Tutoring Buddy 新版本发版标记与打包清单（目标：`v1.3.0`）

> 当前分支已包含 **BuddyCompanion v2（无边框鲜活桌宠 + 阻尼弹簧物理 + 随时改名 + 抛零食/追鼠标/轻选择气泡 + 14 姿势表情剧场）** 全部改动，并在 `CHANGELOG.md` 中以 `[Unreleased · v1.3.0]` 标记。

## 1. 正式发版前需同步修改的 4 处版本号

当你准备把本轮更新正式打包发版（例如 `1.3.0` / `v1.3.0`）时，仅需将以下 4 处从 `1.2.0` / `1.2.0.1` 升级为目标版本号：

1. `package.json`：
   - `"version": "1.3.0"`
   - `"build.buildVersion": "1.3.0.0"`（或 `"1.3.0"`）
   - `"build.portable.artifactName": "TutoringBuddy_v1.3.0_Portable_x64.${ext}"`
2. `src/shared/platform.ts`：
   - `const UPDATE_CURRENT_VERSION = '1.3.0'`
3. `tests/update-checker.test.ts`：
   - 更新测试里断言的当前版本号（与 `package.json` 保持一致）。
4. `CHANGELOG.md`：
   - 将 `## [Unreleased · v1.3.0]` 改为 `## [v1.3.0] - YYYY-MM-DD`。

## 2. 发版前一键验证命令

```powershell
cd D:\program\TutoringBuddy
pnpm typecheck
pnpm test
pnpm smoke
```

## 3. 打包 Windows 便携版 & 推送 GitHub Release

```powershell
# 生成 release/TutoringBuddy_v1.3.0_Portable_x64.exe
pnpm dist:win

# 打版本标签并推送（便于后续回溯和 GitHub Releases 自动更新检测）
git add -A
git commit -m "release(v1.3.0): vivid borderless buddy pet with spring physics & custom naming"
git tag v1.3.0
git push origin main --tags
```

## 4. 本次 `v1.3.0` 桌宠核心变更清单（便于直接复制为 GitHub Release Notes）

- **无边框全身透明桌宠**：移除助手模式外圈小边框与背景框，小龟/小猪以纯透明立绘直接站在工作台上（保留圆形徽章可选）。
- **聚焦小乌龟 & 小猪专属动作生态与随时改名**：移除双宠搭档，为小乌龟（害羞缩壳、4-4-4 呼吸引导）与小猪（360° 翻跟头、元气摇摆舞）打造差异化物理、动作与随时内联改名。
- **阻尼弹簧物理与全新桌面交互玩法**：拎起抛掷滑翔回弹、长按蓄力大跳、追鼠标玩耍、连续抛零食接球 Combo、摇签抽今日教学幸运签、`Alt + 滚轮` 丝滑缩放、敲键盘节拍律动、悬停微胶囊快捷条，以及带 14 套原画微头像和按钮的轻选择对话气泡。
- **全面设置与表情剧场**：支持 `48px–152px` 连续调大小、静置透明度、6 款主题小配饰、软萌合成轻音效、内置备课番茄钟、拖文件到小宠快捷归档与 14 姿势实时表情剧场。
