# Tutoring Buddy — Windows 本地优先家教辅助工作台

面向独立一对一家教老师的本地桌面工作台，基于 **Electron + Vite (`electron-vite`) + React 19 + TypeScript + Tailwind CSS + Node 内置 `node:sqlite`** 构建。所有学生档案、成绩曲线、排课课消、错题归档、备课教案、收支账本与大模型密钥均保存在本机目录中，断网亦可完整使用。

- 详细操作手册：[docs/Tutoring_Buddy_使用说明.md](./docs/Tutoring_Buddy_%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.md)
- 免安装测试包下载：前往右侧 **Releases** 下载最新 `TutoringBuddy_v1.0.1_Windows_x64.zip` 解压即用（64 位 Windows 10 / 11）

## 核心特性

1. **本地优先数据与相对路径归档（`TutorDesk/`）**
   - 默认在程序同级目录建立 `TutorDesk/data/tutor.db` 与 `TutorDesk/files/{学号}_{姓名}/`（支持在设置页随时自定义迁移目录）。
   - 数据库仅记录相对于 `TutorDesk` 的相对路径，整目录拷走即可完成多设备迁移与备份。
2. **22 套专属主题皮肤与高密度工作台骨架**
   - 内置 9 套火候矿物三色、1 套克莱因×蒂芙尼撞色、9+1 套莫兰迪毛玻璃渐变与 2 套夜间深色皮肤，全局零硬编码色值。
   - 48px 顶栏支持 `Ctrl+K` 全局检索、`A- / 100% / A+`（`85%`～`125%`，`Ctrl + / - / 0`）等比缩放；左侧栏支持 `170px`～`340px` 拖拽调宽以及学生快速切换、新建、编辑与删除。
3. **学生档案固定 8 大手风琴模块**
   - **学生基本信息**：年龄、性别、年级选科、课时单价、联系方式、授课地址与通勤路线徽章。
   - **印象与性格画像**：上下单列堆叠「学生性格与学习习惯」与「家长沟通印象与偏好」，支持手写编辑与 AI 提炼。
   - **成绩折线图**：标题栏迷你 SVG 趋势线与涨跌分差徽章，展开查看 Chart.js 动态折线图与历次成绩录入。
   - **授课日历**：下次排课摘要、状态切换、`+ 记录课时` 弹窗一键同步生成课时费收入。
   - **学生薄弱分析**：支持拖拽/选择上传作业试卷自动归档、标签管理、AI 诊断生成与历史报告版本留痕。
   - **备课资料**：拖拽归档讲义与试卷至学生专属文件夹，支持系统默认程序一键打开与资源管理器定位。
   - **收支记账**：参考蜜蜂记账风格，统计累计收入、交通资料支出与净收益，带 `👁/🙈` 小眼睛金额隐私遮罩。
   - **个人备注与提醒**：常驻底部的醒目备忘卡，失焦自动保存。
4. **全业务视图与 OpenAI 兼容 API（含中转站支持）**
   - 涵盖 **总控台**、**排课与课消**、**错题与组卷**（掌握度循环切换、编辑/单删/批量删除、生成可编辑复习组卷清单）、**公共资料库**（分类导入、重命名、删除）、**备课编辑器**（Markdown 实时预览、本地 MD/TXT 导入与附件上传归档）、**个人简历** 与 **API 设置**（兼容 DeepSeek、通义千问、Gemini、OpenAI 及各类 One API / New API 中转站）。

## 目录结构

```text
TutoringBuddy/
├── database/schema.sql         # 8 张核心 SQLite 业务表结构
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
