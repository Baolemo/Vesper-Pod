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
| 教师（教师端 `/teacher`） | `teacher@demo.local` | `Teacher1234!` |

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

### 免登录小游戏

打开 `/play` 可体验教小芽分类、画画指令屋、小小核对员。提供幼儿与小学两种体验，采用本地规则模拟，徽章仅在当前页面会话内保留。试课建议见 [幼儿与小学 AI 游戏课程试行建议](docs/幼儿与小学AI游戏课程试行建议.md)。

### 小芽游戏岛 · 进阶挑战关（`/play/challenge/:gameId`）

- 入口在 `/play` 页面底部的「进阶挑战」6 张卡片：`training` 外星生物训练站、`bridge` 造桥指令工坊、`evidence` 证据追踪局、`route` 电量配送挑战、`fairness` 公平测试实验室、`story` 绘本导演挑战。
- 每款 3 小关，全部是纯前端确定性规则（`web/src/lib/<game>Game.ts` 纯函数，不请求网络、不调用真实模型）；规则、数值、文案与 `docs/reference/challenges/进阶挑战关-6款游戏方案与实现说明.md` 对齐。
- 统一页面骨架（`web/src/pages/Challenges.tsx` + `challengeKit.tsx` + `challengeRun.ts` + `challenges.css`）：深色棋盘（920×430）+ 三张操作卡 + 右侧任务卡（目标 / 3 步步骤 / 进度 / 小芽提示 / 主按钮）；键盘方向键可操作，`prefers-reduced-motion` 时跳过动画；移动端 390px 上下堆叠。
- 徽章写入 `sessionStorage('vp.challenge.badges')`；每局草稿写入 `localStorage('vesper.game.<childId|guest>.<gameId>')`，刷新可恢复；三小关全通过时显示「小芽发现卡」。
- 有登录的孩子上下文时，每通过一小关会静默上报 `POST /api/games/runs`（失败静默降级，不打断孩子）；无登录只在本地保存。家长成长档案新增「游戏岛探索」块（完成次数、六款游戏各自最高星与最近时间、最近发现卡），CSV 同步导出。

### 分龄系统（3–5 / 6–8 / 9–12）

- 三阶段数据与规则在 `web/src/lib/ageBand.ts`：萌芽探索期（3–5 岁，建议 3–5 分钟，`hintMode=demo`，不显示 3 步步骤，最小触控 56px，不做理由题）、能力启蒙期（6–8 岁，8–12 分钟，guided）、创造进阶期（9–12 岁，15–25 分钟，challenge + 理由题）。
- `children.age_band` 增量列（`PRAGMA table_info` + `ALTER TABLE`；老数据按年级推导：1–2 年级 → 6-8，3–6 年级 → 9-12）。`POST /api/children`、`PATCH /api/children/:id` 接受 `ageBand`（只允许 `3-5` / `6-8` / `9-12`，非法值 400 `BAD_AGE_BAND`；不传时按年级推导）；`/api/auth/me`、`/api/children`、`/api/children/:id/map`、成长报告均返回 `ageBand`。
- `/play` 顶部三枚阶段胶囊：游客默认 `6-8`；已登录且有当前孩子时以孩子档案为准并显示孩子昵称，切换时 `PATCH /api/children/:id` 保存，切换后立即生效。挑战关卡片显示「适龄 X 岁」；3–5 阶段卡片上多一行「这个阶段建议大人陪着一起玩」（不阻止进入）。
- 挑战关：3–5 隐藏 3 步步骤，主按钮上方直接显示一句示范提示（≤ 20 字），按钮最小触控高度 56px，页头显示「建议玩 3–5 分钟」；6–8 保持 3 步 + 线索提示；9–12 在通关面板追加三选一「说说你的理由」，答对显示解析、答错显示正确解释，选择写入 `game_runs.insight`（不拦徽章）。
- 六岛关卡页：3–5 在题干区固定显示一句分龄小芽提示，题干字号更大；家长朗读开关与 ReadButton 行为不变。
- 首页 / 孩子档案：显示阶段名与建议单次时长；当天学习时长超过建议上限时在首页给一句温和提醒；家长成长报告新增「孩子当前阶段 + 适龄建议」一行（`report.ts` + CSV 列），并把 9–12 理由题作答次数计入「游戏岛探索」块。

### 学生端

- **探索首页**：孩子昵称 / 年级、星火数、六岛进度卡片、继续探索入口、今日任务。
- **探险地图**：六岛四态（已完成 / 进行中 / 可挑战 / 未解锁）、岛屿切换、关卡列表与星级。
- **四段式关卡**：观察 → 预测 → 尝试 → 解释；步骤可回看，答错可重试，提交后给出解析与参考答案；答对 / 完成即时反馈。
- **10 种互动题型**：单选、多选、配对、排序、拖拽分类（提供点击替代）、选词填空、线索热点、提示词积木、画布描线（只判完成度，不冒充笔顺判定）、训练岛分类器模拟实验（确定性规则表 `table_v1`）。
- **训练岛「教小芽认猫狗」**：选样本 → 开始训练 → 准确率变化 → 3 题入学考试；少喂 / 偏食会看到准确率下降。
- **提示词工坊**：角色 + 任务 + 细节 + 格式四槽位，实时预览提示词；服务端按规则返回预设结果。
- **成长激励**：星火与星星规则公开（完成 1 星、预测正确 +1、解释完整 +1），唯一约束防重复发放；6 枚徽章，不排名、不攀比。
- **错题本**：答错自动收集；展示解析；复练连续 2 次正确标记「已掌握」，再错则重置连续次数；支持按岛筛选。
- **创作工坊**：两个部分共六个模板。原有三个（我的 AI 绘本 / 设计数学小游戏 / 我的英语情景对话）不变：AI 建议 → 孩子选择、修改、写下理由 → 保存历史版本；自动记录「AI 协作声明」。新增三个 AI 创造工坊模块，都沿用同一套作品表与历史版本接口（`/api/children/:id/projects`、`/api/projects/:id`），**全部是本地确定性规则 / 模拟，没有调用真实模型，页面与声明里都写明**：
  - **AI 绘画实验室**（`paintlab`，`web/src/lib/paintLab.ts`）：主体 / 地点 / 风格 / 细节四槽各 4 张词卡，`composePaint` 用固定映射合成一张内联 SVG 画面；改任意一个词卡画面即变；`describePrompt` 把词卡拼成孩子能读懂的「我给 AI 的要求」；`diffPaint` 输出「改动了 风格：蜡笔 → 水彩」清单；右侧把上一版与现在并排对比、可「拿上一版再改改」，另有 3 个可选难度提示。
  - **AI 故事工厂**（`storyfactory`，`web/src/lib/storyFactory.ts`）：`buildStory` 按主角 / 地点 / 问题 / 结局固定生成四格（开场 → 遇到问题 → 想办法 → 结尾）；逐格可改小标题与正文；`checkStoryLogic` 用 4 条规则检查（空正文、主角换人 / 文字里出现别的主角、前面没找到就用上道具、结尾没解决问题），报出「第几格 + 为什么」，并给「改这一格 / 换一个结局 / 重新生成」；保存时带修改理由与声明「故事骨架由本地规则生成，文字由我自己修改」，历史版本可恢复。
  - **AI 发明家工作室**（`inventor`，`web/src/lib/inventorStudio.ts`）：2 个选题（垃圾分类助手 / 教室小管家），每个 5 条测试情况；孩子拼最多 3 条「当……就……」规则；`runRules` 先命中的规则生效、都不命中走默认动作；初始给一条错误规则，所以第一次测试**必然出现 ✗**（实际 vs 期望逐条列出）；`suggestNext` 只指「哪条没走对、可以试试改哪里」，不直接给答案；全部 ✓ 后才允许「保存我的小发明」并填写「我改了什么」。
- **语音朗读**：使用浏览器 `speechSynthesis`，只在孩子主动点击时播放题目 / 英语对话；先做可用性检测，不支持或失败时给出文字提示并可直接看文字继续；家长在成长档案关闭 `readAloud` 后按钮不再出现。
- **提示词多轮追问**：对话岛提示词积木拼好后可点「再追问一句」的预设选项，小芽按规则表返回追问后的修改结果（不接真实模型、不开放自由输入），追问记录随作答保存。
- **移动端**：390px 下折叠导航、底部标签栏、两列岛屿卡片、触控友好。
- **无障碍**：键盘可操作、拖拽类题目均有点击替代、支持 `prefers-reduced-motion`、朗读按钮可关闭、所有信息都能通过文字获取。

### 教师端（第二阶段 · 课堂合作挑战）

- 独立教师账号注册 / 登录（`/teacher`，独立 Cookie 会话）；家庭版学生端导航不出现教师入口。
- 创建课堂房间并生成 4 位房间码、自定义小组（2–6 个，可追加）、把学生昵称加入小组、开始 / 结束 / 重新开始课堂。
- 按小组查看完成情况（勾选完成、移除学生、每组进度条与人次统计）；每 8 秒自动刷新；`GET /api/room/:code` 提供房间码公开只读信息，可用于教室大屏。
- **学生自助加入（第三阶段）**：公开页面 `/join`（无需登录）输入 4 位房间码 → 填写昵称 → 选择小组 → 进入「我的挑战」页，可看到所在小组与组内进度并点击「我完成了」；教师端实时看到自助加入的学生（带「自助加入」标签）。同一房间内昵称唯一，重复输入同一昵称会回到原来的学生凭证；每房间最多 60 人，同 IP 有简单限流；已结束房间、或老师关闭「允许学生自助加入」开关后不能新加入。
- 教师端房间页提供「允许学生自助加入」开关（默认开）和「加入码链接」（`/join?code=XXXX`）文本，方便投屏或发到班级群。
- 只记录昵称与完成情况；进校课堂版去商业化、不向学生收费、无广告。

### 家长端

- 注册 / 登录（scrypt 密码哈希 + HttpOnly Cookie 会话）、监护同意记录。
- 多孩子档案的创建、编辑（昵称 / 年级 / 每日时长提醒）、切换、删除（级联清理）。
- **真实统计报告**：完成关卡、首次作答题目数、首次正确率（只算每题第一次作答）、有效学习时长（90 秒空闲不计入，心跳累计）、复练次数、错题掌握数、提示词追问次数（统计作答 JSON 的 `__followups`）。
- **游戏岛探索**：`GET /api/games/runs` / `GET /api/games/summary` 汇总孩子在小芽游戏岛挑战关的上报记录（每款游戏的尝试次数、最高星、最近时间），成长报告展示「游戏岛探索」块与最近的「小芽发现卡」。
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
│   ├── components/   题型渲染器、原创 SVG 场景 / 图标 / 小芽、朗读按钮
│   ├── lib/          状态上下文、语音朗读、小游戏与挑战关纯规则（play.ts / challenges.ts / *Game.ts）
│   ├── pages/        Login / Home / Map / Level / Wrong / Report / Workshop / Admin / Teacher / Join / Play / Challenges + challenges/*（六款挑战关页面）
├── content/          六岛 JSON（36 关、144 题）与 meta.json（12 项指标）
├── scripts/          内容生成、开发模式、演示进度、截图、UI 冒烟
├── tests/            纯逻辑、内容校验、API 集成、教师端与课堂加入、挑战关、分龄、创造工坊测试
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
| 单元 / 集成 / E2E | 102 项 `npm test` + `scripts/ui-smoke.mjs` 浏览器冒烟（49 项） | `npm test` 含 API 全流程集成测试 |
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
ℹ tests 102
ℹ pass 102
ℹ fail 0
```

- `tests/engine.test.ts`：10 种题型评分、规则表准确率、星星规则、心跳上限。
- `tests/content.test.ts`：36 关 / 144 题规模、四段式结构、答案与 payload 一致性、12 项指标全覆盖、不泄露答案标记。
- `tests/api.test.ts`：真实启动服务进程 + 临时数据库，覆盖 验收 A/B/C/D/E/G/H 与级联删除；含提示词追问次数入报告（`D2`）。
- `tests/speech.test.ts`：朗读可用性检测、中文语音选择、空文本与异常降级。
- `tests/teacher.test.ts`：教师端注册、房间码、分组、添加学生、开始 / 结束、完成标记、房间码公开查询、跨教师隔离。
- `tests/room-join.test.ts`：学生自助加入（房间码校验、昵称、分组、重名复用凭证）、学生「我完成了」与教师端统计、自助开关关闭 403、已结束房间不能加入 / 完成。
- `tests/play.test.ts`：`/play` 三款小游戏的纯规则（分类特征、指令句）。
- `tests/routeGame.test.ts` / `tests/evidenceGame.test.ts` / `tests/bridgeGame.test.ts` / `tests/trainingGame.test.ts` / `tests/fairnessGame.test.ts` / `tests/storyGame.test.ts`：六款挑战关的纯规则验收用例（最短路径、证据判定、造桥预算、训练泛化、公平测试、绘本一致性检查）。
- `tests/gamesApi.test.ts`：`/api/games/runs`、`/api/games/summary` 上报与汇总、gameId 校验、跨家长越权、删除孩子级联删除、进入家长报告与 CSV。
- `tests/ageBand.test.ts`：`bandFromGrade`、`normalizeBand`、三阶段字段差异、`hintFor` 三档互不相同且 3–5 示范句 ≤ 20 字、`whyPrompt`/`judgeWhy` 答案正确性。
- `tests/age-band-api.test.ts`：建孩子带 `ageBand` / 不传按年级推导 / 非法值 400、`PATCH` 改 band、只改年级推导、`map` 与 `report` 带 `ageBand` 与适龄建议、CSV 含阶段列、理由题写入 `whyCount`。
- `tests/paintLab.test.ts`：四槽词卡数量与 id 唯一、`composePaint` 确定性、任一槽改动都会改画面、`describePrompt` 用词卡中文名、`diffPaint` 只列真正改动的槽位、`normalizePrompt` 兜底。
- `tests/storyFactory.test.ts`：固定四格结构、4×4×4×4 全部组合生成的故事都通过逻辑检查，以及四条规则（空正文 / 换主角 / 道具没找到就用到 / 结尾没解决）各自的反例、`normalizeFrames` 与 `normalizeSpec` 兜底。
- `tests/inventorStudio.test.ts`：两选题各 5 条测试、初始规则必然失败、3 条规则内可全过、默认动作与「先写的规则优先」、`suggestNext` 不泄露答案、规则增删改与 3 条上限、`normalizeRules` 过滤非法词卡。
- `tests/api.test.ts`（新增 `H2`）：`paintlab` / `storyfactory` / `inventor` 三个新模板能 POST 建作品、PATCH 存多版本、GET 读回声明（含「本地规则」字样）并在作品列表里出现。

浏览器冒烟（真实点击完成 `know-l1` 四步并结算 + `/play` 与 6 个挑战关各走一遍）：

```text
$ node scripts/ui-smoke.mjs
✓ 登录演示家长  ✓ 创建孩子档案  ✓ 四个步骤提交并返回反馈
✓ 完成关卡并显示结果页  ✓ 首页星火数更新  ✓ 跨家庭访问被拒绝
✓ /play 显示 6 张进阶挑战卡片  ✓ 6 个挑战关均可打开
✓ route 方向键规划 + 小芽估计  ✓ training 训练并测试  ✓ evidence 圈证据提交
✓ bridge 失败原因  ✓ fairness 均衡补充 + 正确解释通过  ✓ story 预览新分镜
✓ 切到 3–5：显示「建议玩 3–5 分钟」，挑战关有示范提示、无 3 步步骤
✓ 切到 9–12：通关后出现「说说你的理由」三选一
✓ 工坊有六个模板标签（含三个新模块）
✓ 绘画实验室：标明本地模拟 / 改词卡后预览变化 / 3 个可选难度提示
✓ 绘画实验室：保存后出现版本记录 / 并排对比 + 改动清单（「改动了 细节：发光 → 下雨」）/ 拿上一版再改改 / 再保存得到第 2 版
✓ 故事工厂：标明本地模拟生成 / 生成固定四格故事板
✓ 故事工厂：删掉正文后检查报出第 2 格的问题，给出改这一格 / 换结局 / 重新生成
✓ 故事工厂：重新生成后检查通过 / 逐格改正文后仍通过 / 保存后出现历史版本与恢复按钮
✓ 发明家工作室：标明本地规则引擎 / 初始规则首测出现 ✗ / ✗ 给出小芽建议但不给答案
✓ 发明家工作室：改对 3 条规则后 5 条测试全部 ✓ → 保存按钮可用 → 保存后出现版本记录
✓ 工坊接口能读回三个新模板作品，带本地模拟声明与多版本
✓ 浏览器无 console 错误
结果：49/49 通过
```

运行截图见 `docs/screenshots/`（登录、首页、地图、训练关、线索热点关、提示词关、多轮追问、错题本、成长报告、创作工坊、内容后台、教师端、学生自助加入、`/play` 小芽游戏岛、六款挑战关 `16`–`21`、分龄 `22`–`23`、创造工坊三个新模块 `24`–`26`、手机端首页）。

---

## 合规提示

- 首版内容、题目、插画、图标全部原创；不宣称「官方认证 / 教材同步 / 提分」。
- 12 项指标为对照《中小学生人工智能素养框架（2026年版）》小学段要求的产品自研映射，不代表官方认证。
- 面向家庭自主使用；商业运营、线下培训与进校需另行核实校外培训分类、教育移动应用备案、生成式 AI 服务备案 / 登记与未成年人个人信息保护要求。
- 默认只收集昵称与学习记录；家长可导出或删除孩子数据；提供每日时长提醒。
- 首次运行自动建表并写入演示账号，**生产环境务必修改默认密码或删除演示账号**。

## 已知问题

见 `docs/已知问题与待核对.md`。
