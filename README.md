# 启明舱 Vesper Pod · 小学生 AI 素养游戏化学习平台

面向小学 3–4 年级（8–10 岁）的 AI 素养学习产品：孩子扮演 AI 探险家，和机器人伙伴「小芽」在 **6 座主题岛** 上通过 **36 个互动实验关卡**、**144 道原创题目** 认识 AI、理解数据与训练、练习提示词、辨别 AI 生成内容、完成 AI 共创作品；家长拥有多孩子档案、真实成长报告、时长提醒与数据导出 / 删除；管理员拥有题目审核与发布后台。

> 仓库地址（上传 GitHub 时使用）：<https://github.com/Baolemo/Vesper-Pod>

---

## 快速开始

环境要求：Node.js ≥ 22.6（本项目在 Node 26 上开发与验证；使用 Node 内置 `node:sqlite` 与 TypeScript 类型擦除，**无需 Docker、无需 PostgreSQL、无需 pnpm**）。

```bash
npm install
npm run seed        # 首次初始化演示数据（可重复执行，幂等）
npm run build       # 构建前端到 web/dist
npm start           # 启动 http://127.0.0.1:8788
```

开发模式（API 8788 + Vite 5173 热更新）：

```bash
npm run dev         # 打开 http://127.0.0.1:5173
```

首次启动时服务端会自动建表并写入种子内容，所以 `npm start` 也可以直接运行；`npm run seed` 用于显式重置 / 补齐演示账号。

### 演示账号（仅本地使用；生产环境务必修改或删除）

| 角色 | 账号 | 密码 |
| --- | --- | --- |
| 家长 | `parent@demo.local` | `Demo1234!` |
| 管理员（内容后台 `/admin`） | `admin@demo.local` | `Admin1234!` |

演示家庭默认有两个孩子：小满（三年级）、小禾（一年级）。可运行 `node scripts/demo-progress.mjs` 通过真实 API 生成一段学习记录（完成后刷新报告即可看到统计）。

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发模式（API + 前端热更新） |
| `npm run build` | 构建前端 `web/dist` |
| `npm start` | 生产启动（API 同时托管前端） |
| `npm run seed` | 建表 + 写入 6 岛 36 关 144 题 + 演示账号 |
| `npm run content` | 由 `scripts/build-content.mjs` 重新生成 `content/*.json` |
| `npm test` | 单元 + 内容校验 + API 集成测试（Node 内置测试运行器） |
| `node scripts/ui-smoke.mjs` | 浏览器端冒烟：真实点击完成一个关卡（需 `npm start` 已运行 + 本机 Chrome） |
| `node scripts/screenshots.mjs` | 重新生成 `docs/screenshots/` 真实运行截图（需服务已启动） |
| `node scripts/demo-progress.mjs` | 给演示账号生成学习记录（需服务已启动） |

---

## 已实现功能

### 学生端

- **探索首页**：孩子昵称 / 年级、星火数、六岛进度卡片、继续探索入口、今日任务。
- **探险地图**：六岛四态（已完成 / 进行中 / 可挑战 / 未解锁）、岛屿切换、关卡列表与星级。
- **四段式关卡**：观察 → 预测 → 尝试 → 解释；步骤可回看，答错可重试，提交后给出解析与参考答案；答对 / 完成即时反馈。
- **10 种互动题型**：单选、多选、配对、排序、拖拽分类（提供点击替代）、选词填空、线索热点、提示词积木、画布描线（只判完成度，不冒充笔顺判定）、训练岛分类器模拟实验（确定性规则表 `table_v1`）。
- **训练岛「教小芽认猫狗」**：选样本 → 开始训练 → 准确率变化 → 3 题入学考试；少喂 / 偏食会看到准确率下降。
- **提示词工坊**：角色 + 任务 + 细节 + 格式四槽位，实时预览提示词；服务端按规则返回预设结果。
- **成长激励**：星火与星星规则公开（完成 1 星、预测正确 +1、解释完整 +1），唯一约束防重复发放；6 枚徽章，不排名、不攀比。
- **错题本**：答错自动收集；展示解析；复练连续 2 次正确标记「已掌握」，再错则重置连续次数；支持按岛筛选。
- **创作工坊**：三个模板（我的 AI 绘本 / 设计数学小游戏 / 我的英语情景对话）；AI 建议 → 孩子选择、修改、写下理由 → 保存历史版本；自动记录「AI 协作声明」。
- **移动端**：390px 下折叠导航、底部标签栏、两列岛屿卡片、触控友好。
- **无障碍**：键盘可操作、拖拽类题目均有点击替代、支持 `prefers-reduced-motion`、朗读开关字段预留。

### 家长端

- 注册 / 登录（scrypt 密码哈希 + HttpOnly Cookie 会话）、监护同意记录。
- 多孩子档案的创建、编辑（昵称 / 年级 / 每日时长提醒）、切换、删除（级联清理）。
- **真实统计报告**：完成关卡、首次作答题目数、首次正确率（只算每题第一次作答）、有效学习时长（90 秒空闲不计入，心跳累计）、复练次数、错题掌握数。
- **AI 素养六力雷达** + 12 项框架指标覆盖情况 + 薄弱知识点 + 近 7 天学习节奏 + 徽章。
- 报告按 本周 / 本月 / 全部 筛选；导出 CSV；打印报告；成长摘要（Mock 或真实模型，只发送脱敏统计）。
- 数据导出（JSON）与删除孩子及关联数据。

### 内容管理后台（`/admin`）

- 管理员登录、概览统计。
- 题目列表（按状态 / 岛屿筛选）、题目详情、机检结果。
- AI 生成候选题（Mock 离线可用；服务端可切真实 OpenAI 兼容模型）、JSON 导入 / 导出。
- 审核通过发布、退回、下架；已发布题目修改自动快照旧版本并创建新版本回到草稿。
- 草稿 / 下架题目不会进入学生端接口；机检覆盖结构、答案一致性、敏感词与适龄检查。

---

## 架构

```text
Vesper Pod(启明舱)/
├── server/src/
│   ├── index.ts      Node HTTP 服务：REST API + 静态资源 + SPA 回退（零第三方依赖）
│   ├── routes.ts     全部 REST 接口、权限与归属校验、审核流程
│   ├── db.ts         node:sqlite 连接与建表（21 张表）
│   ├── engine.ts     确定性评分、规则表、星星与心跳
│   ├── report.ts     家长报告统计与 CSV
│   ├── ai.ts         AIService：MockAIProvider / OpenAICompatibleProvider + 内容机检
│   ├── auth.ts       密码哈希、会话、Cookie、限流
│   └── seed.ts       内容与演示账号种子
├── web/src/
│   ├── App.tsx       路由、登录态、顶栏与移动端标签栏
│   ├── api.ts        fetch 封装与类型
│   ├── components/   题型渲染器、原创 SVG 场景 / 图标 / 小芽
│   └── pages/        Login / Home / Map / Level / Wrong / Report / Workshop / Admin
├── content/          六岛 JSON（36 关、144 题）与 meta.json（12 项指标）
├── scripts/          内容生成、开发模式、演示进度、截图、UI 冒烟
├── tests/            engine / content / api 三组测试
├── docs/             截图、功能清单、优化说明、已知问题
├── server/data/      SQLite 数据文件（已 gitignore）
├── .env.example
└── README.md
```

- 前端：React 19 + TypeScript + Vite + React Router（**未使用 Tailwind**，改用一套设计令牌 CSS 以减少构建依赖，详见「优化说明」）。
- 后端：Node 原生 HTTP + `node:sqlite`（TypeScript 由 Node 直接运行，无需编译步骤）。
- 无需 Docker / PostgreSQL / pnpm；一条 `npm start` 即可离线运行。

### 与《开发任务书 V1》的对应和调整

| 任务书要求 | 本次实现 | 说明 |
| --- | --- | --- |
| React + TS + Vite + React Router + Tailwind | React + TS + Vite + React Router + 设计令牌 CSS | 主动优化：去掉 Tailwind 构建插件与类名负担，保留同一视觉系统 |
| NestJS + PostgreSQL + Prisma + Docker | Node 原生 HTTP + `node:sqlite` + 迁移式建表 | 主动优化：家用电脑零依赖一键启动；实体与约束完整保留（21 张表、唯一约束、事务） |
| 6 岛 × 6 关、≥120 题 | 36 关、144 题（全部原创） | 已实现并测试校验 |
| 9 种题型 | 10 种（新增 `sim_train` 分类器实验） | 已实现并测试校验 |
| 图表 Recharts | 原生 SVG 雷达图 + CSS 柱状图 | 主动优化：减少依赖与包体 |
| 端点清单 | 全部端点已实现（见 `server/src/routes.ts`） | 含额外的 `/api/sim/classifier`、`/api/projects/:id`、`/api/admin/reviews` |
| 单元 / 集成 / E2E | 27 项 `npm test` + `scripts/ui-smoke.mjs` 浏览器冒烟 | `npm test` 含 API 全流程集成测试 |
| AI Mock + OpenAI 兼容 | `server/src/ai.ts` | 真实模型需配置 `.env`（见下） |

### 启用真实模型（可选）

复制 `.env.example` 为 `.env`（或直接设置进程环境变量）：

```env
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://你的模型服务/v1
AI_MODEL=模型名称
AI_API_KEY=服务端密钥
AI_TIMEOUT_MS=15000
AI_MAX_RETRIES=1
```

- 密钥只在服务端读取，不进入前端构建产物。
- 真实模型仅用于：管理员生成候选题、家长成长摘要、创作工坊建议、提示词提示。
- 所有输出都会经过结构 / 答案 / 适龄机检，候选题仍需人工审核才发布。
- **孩子端不开放自由对话**；模型生成的代码永不执行。
- 模型未配置、超时或失败时会返回可理解的提示并降级到 Mock。

---

## 测试与验证结果

```text
$ npm test
ℹ tests 27
ℹ pass 27
ℹ fail 0
```

- `tests/engine.test.ts`：10 种题型评分、规则表准确率、星星规则、心跳上限。
- `tests/content.test.ts`：36 关 / 144 题规模、四段式结构、答案与 payload 一致性、12 项指标全覆盖、不泄露答案标记。
- `tests/api.test.ts`：真实启动服务进程 + 临时数据库，覆盖 验收 A/B/C/D/E/G/H 与级联删除。

浏览器冒烟（真实点击完成 `know-l1` 四步并结算）：

```text
$ node scripts/ui-smoke.mjs
✓ 登录演示家长  ✓ 创建孩子档案  ✓ 四个步骤提交并返回反馈
✓ 完成关卡并显示结果页  ✓ 首页星火数更新  ✓ 跨家庭访问被拒绝  ✓ 无 console 错误
结果：10/10 通过
```

运行截图见 `docs/screenshots/`（登录、首页、地图、训练关、线索热点关、提示词关、错题本、成长报告、创作工坊、内容后台、手机端首页）。

---

## 合规提示

- 首版内容、题目、插画、图标全部原创；不宣称「官方认证 / 教材同步 / 提分」。
- 12 项指标为对照《中小学生人工智能素养框架（2026年版）》小学段要求的产品自研映射，不代表官方认证。
- 面向家庭自主使用；商业运营、线下培训与进校需另行核实校外培训分类、教育移动应用备案、生成式 AI 服务备案 / 登记与未成年人个人信息保护要求。
- 默认只收集昵称与学习记录；家长可导出或删除孩子数据；提供每日时长提醒。
- 首次运行自动建表并写入演示账号，**生产环境务必修改默认密码或删除演示账号**。

## 已知问题

见 `docs/已知问题与待核对.md`。
