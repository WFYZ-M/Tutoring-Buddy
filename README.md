# Tutoring Buddy — Windows 本地优先家教辅助工作台

面向独立一对一家教老师的本地桌面工作台，基于 **Electron + Vite (`electron-vite`) + React 19 + TypeScript + Tailwind CSS + Node 内置 `node:sqlite`** 构建。所有学生档案、成绩曲线、排课课消、错题归档、备课教案、收支账本与大模型密钥均保存在本机目录中，断网亦可完整使用。

- 详细操作手册：[docs/Tutoring_Buddy_使用说明.md](./docs/Tutoring_Buddy_%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.md)
- 免安装测试包下载：前往右侧 **Releases** 下载最新 `TutoringBuddy_v1.1.0_Windows_x64.zip` 解压即用（64 位 Windows 10 / 11）

## 核心特性

1. **本地优先数据与相对路径归档（`TutorDesk/`）**
   - 默认在程序同级目录建立 `TutorDesk/data/tutor.db` 与 `TutorDesk/files/{学号}_{姓名}/`（支持在设置页随时自定义迁移目录）。
   - 数据库仅记录相对于 `TutorDesk` 的相对路径，整目录拷走即可完成多设备迁移与备份。
2. **64px 可收缩图标侧栏与高密度工作台骨架**
   - 点击侧栏顶部 `<` 按钮或按快捷键 `Ctrl+B`，可平滑折叠为 `64px` 纯图标栏（带悬停提示）；展开态支持 `170px`～`340px` 拖拽调宽，并保留学生快速切换、新建、编辑与删除。
   - 48px 顶栏支持 `Ctrl+K` 全局检索。
3. **四角中心锚定拼接学生档案工作台**
   - 将旧 8 栏重组为 **档案与画像**、**教学与学情**（内含成绩折线图、授课日历、薄弱分析、备课资料 4 个子标签）、**收支记录**（含金额隐私遮罩）、**备注提醒**（可勾选清单）四大模块。
   - 未展开卡片 `218×218` 贴紧中心十字交点原位不动，展开后向各自外侧象限撑开；支持 `⋮⋮` 拖拽互换四角位置并持久化记忆。
   - **「随手记」持久化面板**：位于四角工作区下方，支持 `课堂灵感 / 学生状态 / 家长反馈 / 随想` 标签快速记录，存入本地 SQLite `student_quick_notes` 表，并与顶部「全部展开 / 全部收起」联动。
   - **线上 / 线下授课模式与高中选科智能显隐**：切换线下时展开授课地址与通勤路线耗时，切换线上时展示授课软件平台；仅在填写高中年级（高一～高三 / High School）时自动展开选科输入。
4. **左下角统一「设置」中心与中英双语切换**
   - 22 套纯净色卡皮肤切换、`85%`～`125%` 界面字号缩放（`A- / 100% / A+`，`Ctrl + / - / 0`）与 **简体中文 / English** 全界面双语切换，统一收纳至左侧栏最下方「设置」面板；全局零硬编码色值。
5. **全业务视图与 OpenAI 兼容 API（含中转站支持）**
   - 涵盖 **总控台**、**排课与课消**、**错题与组卷**（掌握度循环切换、编辑/单删/批量删除、生成可编辑复习组卷清单）、**公共资料库**（分类导入、重命名、删除）、**备课编辑器**（Markdown 实时预览、本地 MD/TXT 导入与附件上传归档）、**个人简历** 与 **API 设置**（兼容 DeepSeek、通义千问、Gemini、OpenAI 及各类 One API / New API 中转站）。

## 目录结构

```text
TutoringBuddy/
├── database/schema.sql         # 9 张核心 SQLite 业务表结构
├── docs/                       # 完整使用说明文档
├── src/
│   ├── main/                   # Electron 主进程（SQLite DAO、本地文件归档、OpenAI 兼容客户端、IPC）
│   ├── preload/                # contextBridge 安全预加载桥
│   ├── shared/                 # 前后端共享类型契约与 22 套主题元数据
│   └── renderer/               # React 19 + TypeScript + Tailwind 前端界面与各模块面板
└── tests/                      # 数据库与相对路径归档单元测试
```

## 本地开发与构建

环境要求：**Node.js >= 22.13**（推荐 Node 24/26，使用内置 `node:sqlite`）、**pnpm**。

```bash
# 安装依赖
pnpm install

# 启动桌面端开发热更新模式
pnpm dev

# 运行类型检查、单元测试与真实 Electron 窗口冒烟验收
pnpm typecheck
pnpm test
pnpm smoke

# 打包 Windows 单文件便携版与免解压目录版（输出至 release/）
pnpm dist:win
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
