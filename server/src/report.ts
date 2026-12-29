import { getDb, parseJson, todayKey } from "./db.ts";

export const KP_NAMES: Record<string, string> = {
  ai_everyday: "身边的 AI",
  ai_definition: "AI 是什么",
  ai_capability: "AI 的本领",
  ai_boundary: "AI 的能力边界",
  human_agency: "以人为本",
  ai_society: "AI 与社会",
  review_know: "认识岛综合",
  data_definition: "数据是什么",
  data_label: "数据与标签",
  data_quality: "数据质量",
  data_balance: "数据均衡",
  data_bias: "数据偏见",
  review_data: "数据岛综合",
  training_loop: "训练与输入—处理—输出",
  sample_label: "样本与标签",
  training_test: "训练与测试",
  bias_fairness: "偏见与公平",
  iterate: "迭代与优化",
  review_train: "训练岛综合",
  prompt_task: "任务表达",
  prompt_role: "角色设定",
  prompt_detail: "关键细节",
  prompt_format: "格式要求",
  prompt_followup: "多轮追问",
  prompt_rewrite: "重新表达",
  review_talk: "对话岛综合",
  ai_image_clues: "AI 图片破绽",
  ai_hallucination: "AI 幻觉与核实",
  deepfake: "深度伪造",
  privacy: "隐私保护",
  verification: "信息核实",
  review_detect: "辨别岛综合",
  ai_co_creation: "AI 共创",
  ai_rule_design: "规则设计",
  ai_poster: "安全表达",
  evaluate_ai: "评估 AI 建议",
  ai_declaration: "AI 协作声明",
  review_create: "创造岛综合",
};

const REPORT_BANDS: Record<string, { name: string; age: string; session: string; advice: string }> = {
  "3-5": { name: "萌芽探索期", age: "3–5 岁", session: "3–5 分钟", advice: "以语音引导和图形操作为主，单次任务短，反馈直观。" },
  "6-8": { name: "能力启蒙期", age: "6–8 岁", session: "8–12 分钟", advice: "逐步增加多步骤操作，鼓励观察、分类、尝试和解释。" },
  "9-12": { name: "创造进阶期", age: "9–12 岁", session: "15–25 分钟", advice: "增加多条件和开放式任务，鼓励说明自己的判断理由。" },
};

export type Period = "week" | "month" | "all";

export function periodStart(period: Period, now = new Date()): Date | null {
  if (period === "all") return null;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (period === "week" ? 6 : 29));
  return d;
}

interface AttemptRow {
  question_id: string;
  level_id: string;
  question_version: number;
  step: string;
  correct: number;
  created_at: string;
  answer: string;
}

export function computeReport(childId: number, period: Period) {
  const db = getDb();
  const child = db.prepare(`SELECT id, nickname, grade, avatar, daily_limit_min, read_aloud, age_band FROM children WHERE id = ?`).get(childId) as any;
  if (!child) return null;

  const ageBand = REPORT_BANDS[child.age_band] ? (child.age_band as string) : child.grade <= 2 ? "6-8" : "9-12";
  const ageInfo = REPORT_BANDS[ageBand];
  const ageGuide = { band: ageBand, name: ageInfo.name, age: ageInfo.age, session: ageInfo.session, advice: ageInfo.advice };

  const start = periodStart(period);
  const startIso = start ? start.toISOString() : "0000-01-01T00:00:00.000Z";

  const allAttempts = db
    .prepare(`SELECT question_id, level_id, question_version, step, correct, created_at, answer FROM attempts WHERE child_id = ? ORDER BY created_at ASC`)
    .all(childId) as unknown as AttemptRow[];

  const firstAttempts = new Map<string, AttemptRow>();
  for (const a of allAttempts) if (!firstAttempts.has(a.question_id)) firstAttempts.set(a.question_id, a);

  const inPeriod = (iso: string) => iso >= startIso;

  const firstInPeriod = [...firstAttempts.values()].filter((a) => inPeriod(a.created_at));
  const questions = firstInPeriod.length;
  const correctFirst = firstInPeriod.filter((a) => a.correct === 1).length;
  const firstAccuracy = questions ? Math.round((correctFirst / questions) * 100) : 0;

  // 提示词追问次数：统计周期内每次作答 JSON 中的 __followups 长度
  let promptFollowups = 0;
  for (const a of allAttempts) {
    if (!inPeriod(a.created_at)) continue;
    const parsed = parseJson<any>(a.answer, null);
    const list = parsed && typeof parsed === "object" ? parsed.__followups : null;
    if (Array.isArray(list)) promptFollowups += list.length;
  }

  const levelsCompleted = (
    db.prepare(`SELECT COUNT(*) AS n FROM level_progress WHERE child_id = ? AND status = 'completed'`).get(childId) as { n: number }
  ).n;

  const prevStart = start ? new Date(start.getTime() - (period === "week" ? 7 : 30) * 86400000).toISOString() : null;
  const levelsCompletedPrev = prevStart
    ? (
        db
          .prepare(`SELECT COUNT(*) AS n FROM level_progress WHERE child_id = ? AND status = 'completed' AND completed_at < ?`)
          .get(childId, startIso) as { n: number }
      ).n
    : 0;
  const levelsDelta = levelsCompleted - levelsCompletedPrev;

  const sessions = db.prepare(`SELECT day, active_seconds FROM learning_sessions WHERE child_id = ?`).all(childId) as unknown as { day: string; active_seconds: number }[];
  let minutesTotal = 0;
  for (const s of sessions) {
    const iso = `${s.day}T00:00:00.000Z`;
    if (period === "all" || s.day >= (start ? todayKey(start) : "0000-01-01")) minutesTotal += s.active_seconds;
  }
  const minutes = Math.round(minutesTotal / 60);

  const levels = db.prepare(`SELECT id, island_key, title, knowledge_points FROM levels`).all() as unknown as { id: string; island_key: string; title: string; knowledge_points: string }[];
  const levelById = new Map(levels.map((l) => [l.id, l]));
  const islands = db.prepare(`SELECT key, name, scene, ability, color FROM islands ORDER BY sort`).all() as unknown as { key: string; name: string; scene: string; ability: string; color: string }[];

  const radar = islands.map((isl) => {
    const qs = levels.filter((l) => l.island_key === isl.key).map((l) => l.id);
    const attempts = firstInPeriod.filter((a) => qs.includes(a.level_id));
    const score = attempts.length ? Math.round((attempts.filter((a) => a.correct === 1).length / attempts.length) * 100) : 0;
    const completedInIsland = new Set(
      (db.prepare(`SELECT level_id FROM level_progress WHERE child_id = ? AND status = 'completed'`).all(childId) as unknown as { level_id: string }[])
        .map((r) => r.level_id)
        .filter((id) => qs.includes(id)),
    ).size;
    return { key: isl.key, name: isl.name, scene: isl.scene, ability: isl.ability, color: isl.color, score, attempted: attempts.length, completed: completedInIsland };
  });

  const indicators = db.prepare(`SELECT code, dimension, name FROM indicators ORDER BY sort`).all() as unknown as { code: string; dimension: string; name: string }[];
  const coveredCodes = new Set<string>();
  // 指标覆盖：完成关卡中涉及的知识点 → 对应指标（读取 levels.indicators）
  const levelDetails = db.prepare(`SELECT id, indicators FROM levels`).all() as unknown as { id: string; indicators: string }[];
  for (const l of levelDetails) {
    const done = db.prepare(`SELECT 1 FROM level_progress WHERE child_id = ? AND level_id = ? AND status = 'completed'`).get(childId, l.id);
    if (done) for (const code of parseJson<string[]>(l.indicators, [])) coveredCodes.add(code);
  }
  const coverage = {
    covered: coveredCodes.size,
    total: indicators.length,
    items: indicators.map((i) => ({ code: i.code, dimension: i.dimension, name: i.name, covered: coveredCodes.has(i.code) })),
  };

  // 薄弱知识点：首次作答错误最多的知识点
  const wrongByKp = new Map<string, number>();
  for (const a of firstInPeriod) {
    if (a.correct === 1) continue;
    const lv = levelById.get(a.level_id);
    if (!lv) continue;
    for (const kp of parseJson<string[]>(lv.knowledge_points, [])) {
      if (kp.startsWith("review_")) continue;
      wrongByKp.set(kp, (wrongByKp.get(kp) ?? 0) + 1);
    }
  }
  const weakPoints = [...wrongByKp.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([kp, count]) => ({ knowledgePoint: kp, name: KP_NAMES[kp] ?? kp, wrongCount: count }));

  // 近 7 天学习时长
  const daily: { day: string; label: string; minutes: number }[] = [];
  const labels = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = todayKey(d);
    const row = sessions.find((s) => s.day === key);
    daily.push({ day: key, label: i === 0 ? "今天" : labels[d.getDay()], minutes: row ? Math.round(row.active_seconds / 60) : 0 });
  }

  const gameIds = ["training", "bridge", "evidence", "route", "fairness", "story"];
  const gameRows = db
    .prepare(`SELECT game_id, level, completed, attempts, stars, score, insight, created_at FROM game_runs WHERE child_id = ? AND created_at >= ? ORDER BY created_at DESC, id DESC`)
    .all(childId, startIso) as { game_id: string; level: number; completed: number; attempts: number; stars: number; score: number; insight: string | null; created_at: string }[];
  const games = gameIds.map((id) => {
    const rows = gameRows.filter((r) => r.game_id === id);
    return {
      gameId: id,
      runs: rows.length,
      completed: rows.filter((r) => r.completed === 1).length,
      bestStars: rows.reduce((max, r) => Math.max(max, r.stars), 0),
      lastAt: rows[0]?.created_at ?? null,
    };
  });
  const gameCompleted = gameRows.filter((r) => r.completed === 1).length;
  const latestInsight = gameRows.find((r) => r.insight?.startsWith("我发现了"))?.insight ?? gameRows.find((r) => r.insight)?.insight ?? null;
  const whyCount = gameRows.filter((r) => r.insight?.startsWith("理由题：")).length;

  const wrongAgg = db.prepare(`SELECT COUNT(*) AS total, SUM(mastered) AS mastered, SUM(retry_count) AS retries FROM wrong_questions WHERE child_id = ?`).get(childId) as {
    total: number;
    mastered: number | null;
    retries: number | null;
  };

  const badges = db
    .prepare(
      `SELECT b.code, b.name, b.description, cb.earned_at FROM child_badges cb JOIN badges b ON b.code = cb.badge_code WHERE cb.child_id = ? ORDER BY cb.earned_at DESC`,
    )
    .all(childId) as unknown as { code: string; name: string; description: string; earned_at: string }[];

  const wrongTotal = wrongAgg.total ?? 0;
  const wrongMastered = wrongAgg.mastered ?? 0;
  const retryTotal = wrongAgg.retries ?? 0;

  const accuracyLabel = questions ? `${firstAccuracy}%` : "暂无数据";
  const summary = questions
    ? `${child.nickname}在所选时间段完成 ${levelsCompleted} 个关卡、首次作答 ${questions} 道题，首次正确率 ${accuracyLabel}，有效学习 ${minutes} 分钟。${weakPoints.length ? `可以优先复习：${weakPoints.map((w) => w.name).join("、")}。` : "各知识点掌握比较均衡。"}`
    : `${child.nickname}在这段时间还没有完成首次作答，去「探险地图」选择一座岛开始探索吧。`;

  return {
    period,
    child: {
      id: child.id,
      nickname: child.nickname,
      grade: child.grade,
      avatar: child.avatar,
      dailyLimitMin: child.daily_limit_min,
      readAloud: child.read_aloud === 1,
      ageBand,
    },
    ageGuide,
    stats: {
      levelsCompleted,
      levelsDelta,
      questions,
      firstAccuracy,
      correctFirst,
      minutes,
      retryCount: retryTotal,
      wrongTotal,
      wrongMastered,
      promptFollowups,
    },
    radar,
    gameExploration: { completed: gameCompleted, games, latestInsight, whyCount },
    coverage,
    weakPoints,
    daily,
    badges,
    summary,
  };
}

export function reportToCsv(report: NonNullable<ReturnType<typeof computeReport>>): string {
  const rows: string[][] = [];
  rows.push(["指标", "数值"]);
  rows.push(["孩子昵称", report.child.nickname]);
  rows.push(["孩子当前阶段", `${report.ageGuide.name}（${report.ageGuide.age}）`]);
  rows.push(["适龄建议", `${report.ageGuide.advice} 建议单次 ${report.ageGuide.session}`]);
  rows.push(["年级", String(report.child.grade)]);
  rows.push(["统计周期", report.period]);
  rows.push(["完成关卡", String(report.stats.levelsCompleted)]);
  rows.push(["首次作答题目数", String(report.stats.questions)]);
  rows.push(["首次答对题目数", String(report.stats.correctFirst)]);
  rows.push(["首次正确率", `${report.stats.firstAccuracy}%`]);
  rows.push(["有效学习时长（分钟）", String(report.stats.minutes)]);
  rows.push(["提示词追问次数", String(report.stats.promptFollowups)]);
  rows.push(["错题总数", String(report.stats.wrongTotal)]);
  rows.push(["已掌握错题", String(report.stats.wrongMastered)]);
  rows.push(["复练次数", String(report.stats.retryCount)]);
  rows.push(["游戏岛探索完成次数", String(report.gameExploration.completed)]);
  rows.push(["最近发现卡", report.gameExploration.latestInsight ?? ""]);
  rows.push(["说理由次数（9–12）", String(report.gameExploration.whyCount ?? 0)]);
  for (const g of report.gameExploration.games) rows.push([`游戏岛 · ${g.gameId} · 最高星`, String(g.bestStars), String(g.completed), g.lastAt ?? ""]);
  rows.push([]);
  rows.push(["AI 素养六力", "得分", "已作答", "已完成关卡"]);
  for (const r of report.radar) rows.push([r.ability, String(r.score), String(r.attempted), String(r.completed)]);
  rows.push([]);
  rows.push(["薄弱知识点", "错误次数"]);
  for (const w of report.weakPoints) rows.push([w.name, String(w.wrongCount)]);
  rows.push([]);
  rows.push(["最近 7 天", "有效分钟"]);
  for (const d of report.daily) rows.push([d.day, String(d.minutes)]);
  return "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}
