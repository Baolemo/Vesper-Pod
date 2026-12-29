import { randomBytes } from "node:crypto";
import { getDb, nowIso, parseJson, todayKey, tx } from "./db.ts";
import {
  ADMIN_COOKIE,
  SESSION_COOKIE,
  TEACHER_COOKIE,
  createSession,
  destroySession,
  hashPassword,
  rateLimit,
  resolveSession,
  verifyPassword,
} from "./auth.ts";
import { clampHeartbeat, gradeQuestion, simulateClassifier, starsFor } from "./engine.ts";
import { computeReport, periodStart, reportToCsv, type Period } from "./report.ts";
import { createAIService, screenContent } from "./ai.ts";

export interface ApiRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: any;
  cookies: Record<string, string>;
  ip: string;
}
export interface ApiResult {
  status: number;
  body: any;
  headers?: Record<string, string>;
}

class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const ok = (data: any, status = 200, headers?: Record<string, string>): ApiResult => ({ status, body: { ok: true, data }, headers });
const fail = (status: number, code: string, message: string): ApiResult => ({ status, body: { ok: false, error: { code, message } } });

const ai = createAIService();

interface ChildRow {
  id: number;
  parent_id: number;
  nickname: string;
  grade: number;
  avatar: string;
  daily_limit_min: number;
  read_aloud: number;
  age_band: string;
}
interface QuestionRow {
  id: string;
  level_id: string;
  step: string;
  seq: number;
  type: string;
  difficulty: number;
  prompt: string;
  payload: string;
  answer: string;
  explanation: string;
  version: number;
  status: string;
  source_type: string;
  source: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

const AGE_BANDS = ["3-5", "6-8", "9-12"] as const;
type AgeBand = (typeof AGE_BANDS)[number];

function parseAgeBand(v: unknown): AgeBand | null {
  return v === "3-5" || v === "6-8" || v === "9-12" ? v : null;
}

function bandForGrade(grade: number): AgeBand {
  return grade <= 2 ? "6-8" : "9-12";
}

function requireParent(req: ApiRequest) {
  const owner = resolveSession(req.cookies[SESSION_COOKIE], "parent");
  if (!owner) throw new HttpError(401, "UNAUTHENTICATED", "请先登录家长账号");
  return owner;
}
function requireAdmin(req: ApiRequest) {
  const owner = resolveSession(req.cookies[ADMIN_COOKIE], "admin");
  if (!owner) throw new HttpError(401, "ADMIN_UNAUTHENTICATED", "请先登录管理员账号");
  return owner;
}
function requireTeacher(req: ApiRequest) {
  const owner = resolveSession(req.cookies[TEACHER_COOKIE], "teacher");
  if (!owner) throw new HttpError(401, "TEACHER_UNAUTHENTICATED", "请先登录教师账号");
  return owner;
}

function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const db = getDb();
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!db.prepare(`SELECT 1 FROM rooms WHERE code = ?`).get(code)) return code;
  }
  return "R" + Date.now().toString(36).slice(-3).toUpperCase();
}

const GROUP_COLORS = ["#6C5BC9", "#3BBFA4", "#F0A94A", "#E88AA0", "#5B9BE6", "#8B7BD8"];
const MAX_ROOM_MEMBERS = 60;

function studentToken(): string {
  return randomBytes(24).toString("hex");
}

function roomView(room: any) {
  const db = getDb();
  const groups = db.prepare(`SELECT * FROM room_groups WHERE room_id = ? ORDER BY sort, id`).all(room.id) as any[];
  const members = db.prepare(`SELECT * FROM room_members WHERE room_id = ? ORDER BY id`).all(room.id) as any[];
  return {
    id: room.id,
    code: room.code,
    name: room.name,
    status: room.status,
    allowSelfJoin: room.allow_self_join !== 0,
    createdAt: room.created_at,
    startedAt: room.started_at,
    endedAt: room.ended_at,
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      color: g.color,
      members: members
        .filter((m) => m.group_id === g.id)
        .map((m) => ({ id: m.id, nickname: m.nickname, completed: m.completed === 1, selfJoined: m.self_joined === 1 })),
    })),
    totals: { members: members.length, completed: members.filter((m) => m.completed === 1).length },
  };
}

function roomByCode(code: string) {
  const room = getDb().prepare(`SELECT * FROM rooms WHERE code = ?`).get(code) as any;
  if (!room) throw new HttpError(404, "ROOM_NOT_FOUND", "没有找到这个房间码，请检查一下是不是输错了");
  return room;
}

function studentMember(room: any, token: string) {
  const member = getDb().prepare(`SELECT * FROM room_members WHERE room_id = ? AND student_token = ?`).get(room.id, token) as any;
  if (!member) throw new HttpError(401, "STUDENT_TOKEN_INVALID", "登录信息已失效，请重新输入房间码加入");
  return member;
}

function studentMeView(room: any, member: any) {
  const db = getDb();
  const group = db.prepare(`SELECT id, name, color FROM room_groups WHERE id = ?`).get(member.group_id) as any;
  const members = db.prepare(`SELECT id, nickname, completed FROM room_members WHERE room_id = ? AND group_id = ? ORDER BY id`).all(room.id, member.group_id) as any[];
  const completed = members.filter((m) => m.completed === 1).length;
  return {
    room: { code: room.code, name: room.name, status: room.status },
    me: { id: member.id, nickname: member.nickname, completed: member.completed === 1 },
    group: {
      id: member.group_id,
      name: group?.name ?? "",
      color: group?.color ?? GROUP_COLORS[0],
      members: members.map((m) => ({ id: m.id, nickname: m.nickname, completed: m.completed === 1 })),
      completed,
      total: members.length,
    },
  };
}

const GAME_IDS = ["training", "bridge", "evidence", "route", "fairness", "story"];

function gameRunView(r: any) {
  return {
    id: r.id,
    gameId: r.game_id,
    level: r.level,
    completed: r.completed === 1,
    attempts: r.attempts,
    stars: r.stars,
    score: r.score,
    insight: r.insight ?? null,
    createdAt: r.created_at,
  };
}

function gameSummary(childId: number) {
  const rows = getDb()
    .prepare(
      `SELECT game_id, COUNT(*) AS runs, COALESCE(SUM(completed), 0) AS completed, COALESCE(MAX(stars), 0) AS best_stars, MAX(created_at) AS last_at
       FROM game_runs WHERE child_id = ? GROUP BY game_id`,
    )
    .all(childId) as any[];
  return GAME_IDS.map((id) => {
    const r = rows.find((x) => x.game_id === id);
    return {
      gameId: id,
      runs: r ? r.runs : 0,
      completed: r ? r.completed : 0,
      bestStars: r ? r.best_stars : 0,
      lastAt: r ? r.last_at : null,
      unlocked: true,
    };
  });
}

function joinResult(room: any, member: any, existing: boolean) {
  const group = getDb().prepare(`SELECT id, name FROM room_groups WHERE id = ?`).get(member.group_id) as any;
  return {
    studentToken: member.student_token,
    existing,
    member: { id: member.id, nickname: member.nickname, groupId: member.group_id, groupName: group?.name ?? "", completed: member.completed === 1 },
    room: { code: room.code, name: room.name, status: room.status },
  };
}

function ownedRoom(teacherId: number, roomId: number) {
  const room = getDb().prepare(`SELECT * FROM rooms WHERE id = ?`).get(roomId) as any;
  if (!room || room.teacher_id !== teacherId) throw new HttpError(404, "ROOM_NOT_FOUND", "找不到这个课堂房间");
  return room;
}

function requireChild(req: ApiRequest, parentId: number, childId: number): ChildRow {
  const child = getDb().prepare(`SELECT * FROM children WHERE id = ?`).get(childId) as unknown as ChildRow | undefined;
  if (!child || child.parent_id !== parentId) throw new HttpError(404, "CHILD_NOT_FOUND", "找不到这个孩子档案");
  return child;
}

function publicQuestion(row: QuestionRow) {
  return {
    id: row.id,
    levelId: row.level_id,
    step: row.step,
    seq: row.seq,
    type: row.type,
    difficulty: row.difficulty,
    prompt: row.prompt,
    payload: parseJson<any>(row.payload, {}),
    version: row.version,
  };
}

/* ---------------- 地图与解锁 ---------------- */
function islandRows() {
  return getDb().prepare(`SELECT * FROM islands ORDER BY sort`).all() as unknown as { key: string; name: string; scene: string; tagline: string; ability: string; color: string; icon: string }[];
}
function levelRows(islandKey?: string) {
  const rows = islandKey
    ? getDb().prepare(`SELECT * FROM levels WHERE island_key = ? ORDER BY seq`).all(islandKey)
    : getDb().prepare(`SELECT * FROM levels ORDER BY island_key, seq`).all();
  return rows as unknown as { id: string; island_key: string; seq: number; title: string; summary: string; knowledge_points: string; indicators: string; minutes: number; status: string; steps: string }[];
}
function completedLevelIds(childId: number): Set<string> {
  const rows = getDb().prepare(`SELECT level_id FROM level_progress WHERE child_id = ? AND status = 'completed'`).all(childId) as unknown as { level_id: string }[];
  return new Set(rows.map((r) => r.level_id));
}
function starTotal(childId: number): number {
  const row = getDb().prepare(`SELECT COALESCE(SUM(amount), 0) AS n FROM star_ledger WHERE child_id = ?`).get(childId) as { n: number };
  return row.n;
}
function starsByLevel(childId: number): Map<string, number> {
  const rows = getDb().prepare(`SELECT level_id, stars FROM level_progress WHERE child_id = ?`).all(childId) as unknown as { level_id: string; stars: number }[];
  return new Map(rows.map((r) => [r.level_id, r.stars]));
}
function unlockedIslandMap(childId: number) {
  const islands = islandRows();
  const levels = levelRows();
  const done = completedLevelIds(childId);
  const map = new Map<string, boolean>();
  islands.forEach((isl, idx) => {
    if (idx < 2) {
      map.set(isl.key, true);
      return;
    }
    const prev = islands[idx - 1];
    const prevDone = levels.filter((l) => l.island_key === prev.key && done.has(l.id)).length;
    map.set(isl.key, prevDone >= 2);
  });
  return map;
}

function buildMap(childId: number, child: ChildRow) {
  const islands = islandRows();
  const levels = levelRows();
  const done = completedLevelIds(childId);
  const stars = starsByLevel(childId);
  const unlocked = unlockedIslandMap(childId);
  const todayRow = getDb().prepare(`SELECT active_seconds FROM learning_sessions WHERE child_id = ? AND day = ?`).get(childId, todayKey()) as { active_seconds: number } | undefined;
  return {
    child: {
      id: child.id,
      nickname: child.nickname,
      grade: child.grade,
      avatar: child.avatar,
      dailyLimitMin: child.daily_limit_min,
      readAloud: child.read_aloud === 1,
      ageBand: parseAgeBand(child.age_band) ?? bandForGrade(child.grade),
    },
    stars: starTotal(childId),
    todayMinutes: Math.round((todayRow?.active_seconds ?? 0) / 60),
    islands: islands.map((isl) => {
      const lvls = levels.filter((l) => l.island_key === isl.key);
      return {
        key: isl.key,
        name: isl.name,
        scene: isl.scene,
        tagline: isl.tagline,
        ability: isl.ability,
        color: isl.color,
        icon: isl.icon,
        unlocked: unlocked.get(isl.key) ?? false,
        completed: lvls.filter((l) => done.has(l.id)).length,
        total: lvls.length,
        levels: lvls.map((l) => ({
          id: l.id,
          seq: l.seq,
          title: l.title,
          summary: l.summary,
          minutes: l.minutes,
          indicators: parseJson<string[]>(l.indicators, []),
          state: done.has(l.id) ? "completed" : "not_started",
          stars: stars.get(l.id) ?? 0,
        })),
      };
    }),
  };
}

/* ---------------- 徽章 ---------------- */
const BADGE_CHECKS: { code: string; check: (childId: number) => boolean }[] = [
  { code: "first_level", check: (c) => completedCount(c) >= 1 },
  { code: "explorer_6", check: (c) => islandsWithOne(c) >= 6 },
  { code: "review_master", check: (c) => masteredWrong(c) >= 3 },
  { code: "eye_of_truth", check: (c) => islandCompleted(c, "detect") >= 3 },
  { code: "creator", check: (c) => creativeRevisionCount(c) >= 3 },
  { code: "trainer", check: (c) => islandCompleted(c, "train") >= 6 },
];
function completedCount(c: number) {
  return (getDb().prepare(`SELECT COUNT(*) AS n FROM level_progress WHERE child_id = ? AND status = 'completed'`).get(c) as { n: number }).n;
}
function islandsWithOne(c: number) {
  const done = completedLevelIds(c);
  const levels = levelRows();
  return new Set(levels.filter((l) => done.has(l.id)).map((l) => l.island_key)).size;
}
function masteredWrong(c: number) {
  return (getDb().prepare(`SELECT COUNT(*) AS n FROM wrong_questions WHERE child_id = ? AND mastered = 1`).get(c) as { n: number }).n;
}
function islandCompleted(c: number, island: string) {
  const done = completedLevelIds(c);
  return levelRows(island).filter((l) => done.has(l.id)).length;
}
function creativeRevisionCount(c: number) {
  return (
    getDb().prepare(`SELECT COUNT(*) AS n FROM creative_revisions r JOIN creative_projects p ON p.id = r.project_id WHERE p.child_id = ?`).get(c) as { n: number }
  ).n;
}
function evaluateBadges(childId: number): { code: string; name: string; description: string }[] {
  const db = getDb();
  const earned: { code: string; name: string; description: string }[] = [];
  for (const b of BADGE_CHECKS) {
    if (!b.check(childId)) continue;
    const exists = db.prepare(`SELECT 1 FROM child_badges WHERE child_id = ? AND badge_code = ?`).get(childId, b.code);
    if (exists) continue;
    db.prepare(`INSERT INTO child_badges (child_id, badge_code, earned_at) VALUES (?, ?, ?)`).run(childId, b.code, nowIso());
    const info = db.prepare(`SELECT name, description FROM badges WHERE code = ?`).get(b.code) as { name: string; description: string } | undefined;
    if (info) earned.push({ code: b.code, name: info.name, description: info.description });
  }
  return earned;
}

/* ---------------- 奖品与完成关卡 ---------------- */
function completeLevel(childId: number, levelId: string) {
  const db = getDb();
  const qs = db.prepare(`SELECT * FROM questions WHERE level_id = ? AND status = 'published' ORDER BY seq`).all(levelId) as unknown as QuestionRow[];
  if (qs.length === 0) throw new HttpError(404, "LEVEL_EMPTY", "这个关卡还没有题目");
  const latest = new Map<string, { correct: number }>();
  for (const q of qs) {
    const row = db.prepare(`SELECT correct FROM attempts WHERE child_id = ? AND question_id = ? ORDER BY id DESC LIMIT 1`).get(childId, q.id) as { correct: number } | undefined;
    if (!row) throw new HttpError(400, "STEP_NOT_DONE", "还有步骤没有完成，先把四个步骤都试一遍吧");
    latest.set(q.id, row);
  }
  const predictQ = qs.find((q) => q.step === "predict");
  const explainQ = qs.find((q) => q.step === "explain");
  const predictOk = predictQ ? latest.get(predictQ.id)?.correct === 1 : false;
  const explainOk = explainQ ? latest.get(explainQ.id)?.correct === 1 : false;
  const stars = starsFor(predictOk, explainOk);
  const now = nowIso();
  const newBadges = tx(() => {
    const prev = db.prepare(`SELECT stars FROM level_progress WHERE child_id = ? AND level_id = ?`).get(childId, levelId) as { stars: number } | undefined;
    const best = Math.max(prev?.stars ?? 0, stars);
    db.prepare(
      `INSERT INTO level_progress (child_id, level_id, stars, status, completed_at, updated_at) VALUES (?, ?, ?, 'completed', ?, ?)
       ON CONFLICT(child_id, level_id) DO UPDATE SET stars = ?, status = 'completed', completed_at = COALESCE(completed_at, excluded.completed_at), updated_at = excluded.updated_at`,
    ).run(childId, levelId, best, now, now, best);
    const insStar = db.prepare(`INSERT OR IGNORE INTO star_ledger (child_id, level_id, reason_key, amount, label, created_at) VALUES (?, ?, ?, ?, ?, ?)`);
    insStar.run(childId, levelId, "complete", 1, "完成关卡", now);
    if (predictOk) insStar.run(childId, levelId, "predict", 1, "预测正确", now);
    if (explainOk) insStar.run(childId, levelId, "explain", 1, "解释完整", now);
    return evaluateBadges(childId);
  });
  return { stars, starTotal: starTotal(childId), newBadges };
}

/* ---------------- 题目机检 ---------------- */
function machineCheck(q: any): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const types = ["single_choice", "multi_select", "matching", "ordering", "drag_classify", "fill_blank", "hotspot", "prompt_builder", "canvas_draw", "sim_train"];
  if (!q || typeof q.prompt !== "string" || !q.prompt.trim()) reasons.push("缺少题干");
  if (!types.includes(q?.type)) reasons.push("不支持的题型");
  const p = q?.payload;
  const a = q?.answer;
  if (!p || typeof p !== "object") reasons.push("缺少 payload");
  if (a === undefined || a === null) reasons.push("缺少答案");
  if (reasons.length === 0) {
    if (q.type === "single_choice") {
      const texts = (p.options ?? []).map((o: any) => o.text);
      if (!texts.includes(a)) reasons.push("答案不在选项中");
    } else if (q.type === "multi_select") {
      const texts = (p.options ?? []).map((o: any) => o.text);
      if (!Array.isArray(a) || a.some((x: string) => !texts.includes(x))) reasons.push("多选答案不在选项中");
    } else if (q.type === "matching") {
      const rights = (p.right ?? []).map((o: any) => o.text);
      if (Object.values(a).some((v) => !rights.includes(v as string))) reasons.push("配对答案不在候选项中");
    } else if (q.type === "ordering") {
      const texts = (p.items ?? []).map((o: any) => o.text);
      if (!Array.isArray(a) || a.length !== texts.length || a.some((x: string) => !texts.includes(x))) reasons.push("排序答案不完整");
    } else if (q.type === "drag_classify") {
      const cats = (p.categories ?? []).map((o: any) => o.text);
      for (const it of p.items ?? []) {
        if (!a[it.text] || !cats.includes(a[it.text])) reasons.push(`分类项「${it.text}」缺少正确类别`);
      }
    } else if (q.type === "fill_blank") {
      if (!Array.isArray(a) || a.length !== (p.blanks ?? []).length) reasons.push("填空答案数量不符");
    } else if (q.type === "hotspot") {
      const ids = (p.spots ?? []).map((s: any) => s.id);
      if (!Array.isArray(a) || a.some((x: string) => !ids.includes(x))) reasons.push("热点答案不存在");
    } else if (q.type === "prompt_builder") {
      for (const s of p.slots ?? []) if (!(a[s.key] ?? []).some((x: any) => (s.options ?? []).some((o: any) => o.text === x && o.ok))) reasons.push(`提示词槽位「${s.label}」缺少合格选项`);
    }
  }
  const screen = screenContent(`${q?.prompt ?? ""} ${q?.explanation ?? ""}`);
  if (!screen.ok) reasons.push(...screen.reasons);
  return { ok: reasons.length === 0, reasons };
}

function adminQuestionView(row: QuestionRow) {
  return {
    id: row.id,
    levelId: row.level_id,
    step: row.step,
    seq: row.seq,
    type: row.type,
    difficulty: row.difficulty,
    prompt: row.prompt,
    payload: parseJson<any>(row.payload, {}),
    answer: parseJson<any>(row.answer, null),
    explanation: row.explanation,
    version: row.version,
    status: row.status,
    sourceType: row.source_type,
    source: row.source,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    updatedAt: row.updated_at,
  };
}

/* ---------------- 主路由 ---------------- */
export async function handleApi(req: ApiRequest): Promise<ApiResult> {
  const { method, path, query, body } = req;
  try {
    const db = getDb();

    if (method === "GET" && path === "/api/health") {
      return ok({ status: "ok", name: "启明舱 Vesper Pod", time: nowIso() });
    }

    /* ---- 家长认证 ---- */
    if (method === "POST" && path === "/api/auth/register") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");
      const name = String(body?.name ?? "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "BAD_EMAIL", "请输入正确的邮箱地址");
      if (password.length < 8) throw new HttpError(400, "WEAK_PASSWORD", "密码至少需要 8 位");
      if (!name) throw new HttpError(400, "BAD_NAME", "请填写家长称呼");
      if (body?.consent !== true) throw new HttpError(400, "CONSENT_REQUIRED", "需要同意儿童个人信息保护规则才能注册");
      if (!rateLimit(`register:${req.ip}`, 10, 60000)) throw new HttpError(429, "RATE_LIMITED", "操作太快了，请稍后再试");
      if (db.prepare(`SELECT 1 FROM parents WHERE email = ?`).get(email)) throw new HttpError(409, "EMAIL_TAKEN", "这个邮箱已经注册过了");
      const now = nowIso();
      const res = db
        .prepare(`INSERT INTO parents (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)`)
        .run(email, hashPassword(password), name, now);
      const parentId = Number(res.lastInsertRowid);
      db.prepare(`INSERT INTO consents (parent_id, version, agreed_at, items) VALUES (?, ?, ?, ?)`).run(
        parentId,
        "2026-12",
        now,
        JSON.stringify(["已阅读并同意《儿童个人信息保护规则》", "已确认是孩子的监护人"]),
      );
      const token = createSession("parent", parentId);
      return ok({ parent: { id: parentId, email, name } }, 201, { "Set-Cookie": cookieFor(SESSION_COOKIE, token) });
    }

    if (method === "POST" && path === "/api/auth/login") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");
      if (!rateLimit(`login:${req.ip}:${email}`, 10, 60000)) throw new HttpError(429, "RATE_LIMITED", "尝试次数太多，请稍后再试");
      const row = db.prepare(`SELECT id, email, name, password_hash FROM parents WHERE email = ?`).get(email) as
        | { id: number; email: string; name: string; password_hash: string }
        | undefined;
      if (!row || !verifyPassword(password, row.password_hash)) throw new HttpError(401, "BAD_CREDENTIALS", "邮箱或密码不正确");
      const token = createSession("parent", row.id);
      return ok({ parent: { id: row.id, email: row.email, name: row.name } }, 200, { "Set-Cookie": cookieFor(SESSION_COOKIE, token) });
    }

    if (method === "POST" && path === "/api/auth/logout") {
      destroySession(req.cookies[SESSION_COOKIE] ?? "");
      return ok({ loggedOut: true }, 200, { "Set-Cookie": cookieFor(SESSION_COOKIE, "", 0) });
    }

    if (method === "GET" && path === "/api/auth/me") {
      const owner = requireParent(req);
      const parent = db.prepare(`SELECT id, email, name FROM parents WHERE id = ?`).get(owner.id) as any;
      const children = db.prepare(`SELECT * FROM children WHERE parent_id = ? ORDER BY id`).all(owner.id) as unknown as ChildRow[];
      return ok({ parent, children: children.map(childView) });
    }

    /* ---- 孩子档案 ---- */
    if (method === "GET" && path === "/api/children") {
      const owner = requireParent(req);
      const rows = db.prepare(`SELECT * FROM children WHERE parent_id = ? ORDER BY id`).all(owner.id) as unknown as ChildRow[];
      return ok(rows.map((c) => ({ ...childView(c), stars: starTotal(c.id), completed: completedLevelIds(c.id).size })));
    }

    if (method === "POST" && path === "/api/children") {
      const owner = requireParent(req);
      const nickname = String(body?.nickname ?? "").trim();
      const grade = Number(body?.grade ?? 3);
      if (!nickname || nickname.length > 12) throw new HttpError(400, "BAD_NICKNAME", "昵称需要 1–12 个字（请使用昵称，不要填真实姓名）");
      if (![1, 2, 3, 4, 5, 6].includes(grade)) throw new HttpError(400, "BAD_GRADE", "年级需要在 1–6 之间");
      const hasBand = body?.ageBand !== undefined && body?.ageBand !== null && body?.ageBand !== "";
      const requestedBand = hasBand ? parseAgeBand(body.ageBand) : null;
      if (hasBand && !requestedBand) throw new HttpError(400, "BAD_AGE_BAND", "年龄阶段只能是 3-5、6-8 或 9-12");
      const ageBand = requestedBand ?? bandForGrade(grade);
      const res = db
        .prepare(`INSERT INTO children (parent_id, nickname, grade, avatar, daily_limit_min, read_aloud, age_band, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(owner.id, nickname, grade, String(body?.avatar ?? "sprout").slice(0, 20), clampInt(body?.dailyLimitMin, 15, 60, 30), body?.readAloud === false ? 0 : 1, ageBand, nowIso());
      return ok({ id: Number(res.lastInsertRowid), nickname, grade, ageBand }, 201);
    }

    let m = path.match(/^\/api\/children\/(\d+)$/);
    if (m && method === "PATCH") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const nickname = body?.nickname !== undefined ? String(body.nickname).trim() : child.nickname;
      const grade = body?.grade !== undefined ? Number(body.grade) : child.grade;
      if (!nickname || nickname.length > 12) throw new HttpError(400, "BAD_NICKNAME", "昵称需要 1–12 个字");
      if (![1, 2, 3, 4, 5, 6].includes(grade)) throw new HttpError(400, "BAD_GRADE", "年级需要在 1–6 之间");
      let ageBand: AgeBand = parseAgeBand(child.age_band) ?? bandForGrade(child.grade);
      if (body?.ageBand !== undefined) {
        const parsed = parseAgeBand(body.ageBand);
        if (!parsed) throw new HttpError(400, "BAD_AGE_BAND", "年龄阶段只能是 3-5、6-8 或 9-12");
        ageBand = parsed;
      } else if (body?.grade !== undefined && grade !== child.grade) {
        ageBand = bandForGrade(grade);
      }
      db.prepare(`UPDATE children SET nickname = ?, grade = ?, avatar = ?, daily_limit_min = ?, read_aloud = ?, age_band = ? WHERE id = ?`).run(
        nickname,
        grade,
        String(body?.avatar ?? child.avatar).slice(0, 20),
        clampInt(body?.dailyLimitMin ?? child.daily_limit_min, 15, 60, 30),
        (body?.readAloud === undefined ? child.read_aloud : body.readAloud ? 1 : 0) as number,
        ageBand,
        child.id,
      );
      return ok({ updated: true, ageBand });
    }
    if (m && method === "DELETE") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      tx(() => {
        const id = child.id;
        const projects = db.prepare(`SELECT id FROM creative_projects WHERE child_id = ?`).all(id) as unknown as { id: number }[];
        for (const p of projects) db.prepare(`DELETE FROM creative_revisions WHERE project_id = ?`).run(p.id);
        db.prepare(`DELETE FROM creative_projects WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM attempts WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM level_progress WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM star_ledger WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM wrong_questions WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM child_badges WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM learning_sessions WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM game_runs WHERE child_id = ?`).run(id);
        db.prepare(`DELETE FROM children WHERE id = ?`).run(id);
      });
      return ok({ deleted: true });
    }

    m = path.match(/^\/api\/children\/(\d+)\/map$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      return ok(buildMap(child.id, child));
    }

    m = path.match(/^\/api\/children\/(\d+)\/wrong-questions$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const island = query.get("island");
      const rows = db
        .prepare(
          `SELECT w.id, w.question_id, w.question_version, w.last_answer, w.correct_answer, w.explanation, w.wrong_count, w.retry_count, w.streak, w.mastered, w.updated_at,
                  q.prompt, q.type, q.payload, q.level_id, q.step, l.title AS level_title, l.island_key, i.name AS island_name
           FROM wrong_questions w JOIN questions q ON q.id = w.question_id JOIN levels l ON l.id = q.level_id JOIN islands i ON i.key = l.island_key
           WHERE w.child_id = ? ORDER BY w.mastered ASC, w.updated_at DESC`,
        )
        .all(child.id) as any[];
      const list = rows
        .filter((r) => !island || r.island_key === island)
        .map((r) => ({
          id: r.id,
          questionId: r.question_id,
          questionVersion: r.question_version,
          prompt: r.prompt,
          type: r.type,
          payload: parseJson<any>(r.payload, {}),
          levelId: r.level_id,
          levelTitle: r.level_title,
          islandKey: r.island_key,
          islandName: r.island_name,
          explanation: r.explanation,
          wrongCount: r.wrong_count,
          retryCount: r.retry_count,
          streak: r.streak,
          mastered: r.mastered === 1,
          updatedAt: r.updated_at,
        }));
      return ok(list);
    }

    m = path.match(/^\/api\/wrong-questions\/(\d+)\/retry$/);
    if (m && method === "POST") {
      const owner = requireParent(req);
      const wq = db
        .prepare(`SELECT w.*, c.parent_id FROM wrong_questions w JOIN children c ON c.id = w.child_id WHERE w.id = ?`)
        .get(Number(m[1])) as any;
      if (!wq || wq.parent_id !== owner.id) throw new HttpError(404, "WRONG_NOT_FOUND", "找不到这道错题");
      const q = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(wq.question_id) as unknown as QuestionRow | undefined;
      if (!q) throw new HttpError(404, "QUESTION_NOT_FOUND", "题目不存在");
      const grade = gradeQuestion({ id: q.id, type: q.type as any, payload: parseJson<any>(q.payload, {}), answer: parseJson<any>(q.answer, null), step: q.step }, body?.answer);
      let streak = 0;
      let mastered = 0;
      if (grade.correct) {
        streak = wq.streak + 1;
        mastered = streak >= 2 ? 1 : 0;
      }
      db.prepare(`UPDATE wrong_questions SET retry_count = retry_count + 1, streak = ?, mastered = ?, updated_at = ? WHERE id = ?`).run(streak, mastered, nowIso(), wq.id);
      const newBadges = evaluateBadges(wq.child_id);
      return ok({ correct: grade.correct, detail: grade.detail, explanation: q.explanation, streak, mastered: mastered === 1, newBadges });
    }

    m = path.match(/^\/api\/children\/(\d+)\/report$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const period = parsePeriod(query.get("period"));
      const report = computeReport(child.id, period);
      if (!report) throw new HttpError(404, "REPORT_EMPTY", "暂时没有可统计的数据");
      let summary = report.summary;
      if (query.get("ai") === "1") {
        summary = await ai.generateParentSummary({
          nickname: child.nickname,
          grade: child.grade,
          levelsCompleted: report.stats.levelsCompleted,
          questions: report.stats.questions,
          firstAccuracy: report.stats.firstAccuracy,
          minutes: report.stats.minutes,
          weakPoints: report.weakPoints.map((w) => w.name),
        });
      }
      return ok({ ...report, summary, aiProvider: ai.provider });
    }

    m = path.match(/^\/api\/children\/(\d+)\/report\/export$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const report = computeReport(child.id, parsePeriod(query.get("period")));
      if (!report) throw new HttpError(404, "REPORT_EMPTY", "暂时没有可导出的数据");
      return { status: 200, body: reportToCsv(report), headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="vesper-report-${child.id}.csv"` } };
    }

    m = path.match(/^\/api\/children\/(\d+)\/export$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const data = {
        exportedAt: nowIso(),
        child: childView(child),
        map: buildMap(child.id, child),
        report: computeReport(child.id, "all"),
        projects: db.prepare(`SELECT * FROM creative_projects WHERE child_id = ?`).all(child.id),
      };
      return ok(data);
    }

    m = path.match(/^\/api\/children\/(\d+)\/heartbeat$/);
    if (m && method === "POST") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const seconds = clampHeartbeat(Number(body?.seconds ?? 0));
      if (seconds > 0) {
        const day = todayKey();
        db.prepare(
          `INSERT INTO learning_sessions (child_id, day, active_seconds, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(child_id, day) DO UPDATE SET active_seconds = active_seconds + excluded.active_seconds, updated_at = excluded.updated_at`,
        ).run(child.id, day, seconds, nowIso());
      }
      return ok({ recorded: seconds });
    }

    m = path.match(/^\/api\/children\/(\d+)\/badges$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const all = db.prepare(`SELECT code, name, description FROM badges ORDER BY code`).all() as any[];
      const earned = db.prepare(`SELECT badge_code, earned_at FROM child_badges WHERE child_id = ?`).all(child.id) as any[];
      return ok(all.map((b) => ({ ...b, earned: earned.some((e) => e.badge_code === b.code), earnedAt: earned.find((e) => e.badge_code === b.code)?.earned_at ?? null })));
    }

    /* ---- 游戏岛挑战关记录 ---- */
    if (method === "POST" && path === "/api/games/runs") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(body?.childId));
      const gameId = String(body?.gameId ?? "");
      if (!GAME_IDS.includes(gameId)) throw new HttpError(400, "BAD_GAME", "没有这个挑战关");
      const level = clampInt(body?.level, 1, 3, 1);
      const attempts = clampInt(body?.attempts, 0, 999, 1);
      const stars = clampInt(body?.stars, 0, 3, 0);
      const score = clampInt(body?.score, 0, 1000, 0);
      const completed = body?.completed ? 1 : 0;
      const insight = body?.insight == null ? null : String(body.insight).trim().slice(0, 200) || null;
      const res = db
        .prepare(`INSERT INTO game_runs (child_id, game_id, level, completed, attempts, stars, score, insight, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(child.id, gameId, level, completed, attempts, stars, score, insight, nowIso());
      return ok(gameRunView(db.prepare(`SELECT * FROM game_runs WHERE id = ?`).get(Number(res.lastInsertRowid))), 201);
    }

    if (method === "GET" && path === "/api/games/runs") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(query.get("childId")));
      const rows = db.prepare(`SELECT * FROM game_runs WHERE child_id = ? ORDER BY id DESC LIMIT 100`).all(child.id) as any[];
      return ok({ runs: rows.map(gameRunView), summary: gameSummary(child.id) });
    }

    if (method === "GET" && path === "/api/games/summary") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(query.get("childId")));
      return ok(gameSummary(child.id));
    }

    /* ---- 关卡 ---- */
    m = path.match(/^\/api\/levels\/([a-z0-9-]+)$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const childId = Number(query.get("childId"));
      const child = requireChild(req, owner.id, childId);
      const level = db.prepare(`SELECT * FROM levels WHERE id = ?`).get(m[1]) as any;
      if (!level) throw new HttpError(404, "LEVEL_NOT_FOUND", "关卡不存在");
      const unlocked = unlockedIslandMap(child.id);
      if (!unlocked.get(level.island_key)) throw new HttpError(403, "ISLAND_LOCKED", "这座岛还没有解锁，先完成前面的岛吧");
      const island = db.prepare(`SELECT * FROM islands WHERE key = ?`).get(level.island_key) as any;
      const qs = db.prepare(`SELECT * FROM questions WHERE level_id = ? AND status = 'published' ORDER BY seq`).all(level.id) as unknown as QuestionRow[];
      const steps = qs.map((q) => {
        const att = db.prepare(`SELECT correct, answer, created_at FROM attempts WHERE child_id = ? AND question_id = ? ORDER BY id DESC LIMIT 1`).get(child.id, q.id) as { correct: number; answer: string; created_at: string } | undefined;
        return {
          key: q.step,
          label: stepLabel(q.step),
          question: publicQuestion(q),
          attempt: att ? { correct: att.correct === 1, answer: parseJson<any>(att.answer, null) } : null,
        };
      });
      const progress = db.prepare(`SELECT stars, status FROM level_progress WHERE child_id = ? AND level_id = ?`).get(child.id, level.id) as { stars: number; status: string } | undefined;
      return ok({
        level: { id: level.id, title: level.title, summary: level.summary, minutes: level.minutes, seq: level.seq, islandKey: level.island_key, indicators: parseJson<string[]>(level.indicators, []) },
        island: { key: island.key, name: island.name, scene: island.scene, color: island.color },
        steps,
        progress: { stars: progress?.stars ?? 0, status: progress?.status ?? "not_started" },
        simulatorRule: "table_v1",
      });
    }

    m = path.match(/^\/api\/levels\/([a-z0-9-]+)\/attempts$/);
    if (m && method === "POST") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(body?.childId));
      const level = db.prepare(`SELECT * FROM levels WHERE id = ?`).get(m[1]) as any;
      if (!level) throw new HttpError(404, "LEVEL_NOT_FOUND", "关卡不存在");
      if (!unlockedIslandMap(child.id).get(level.island_key)) throw new HttpError(403, "ISLAND_LOCKED", "这座岛还没有解锁");
      const q = db.prepare(`SELECT * FROM questions WHERE id = ? AND level_id = ? AND status = 'published'`).get(String(body?.questionId ?? ""), level.id) as unknown as QuestionRow | undefined;
      if (!q) throw new HttpError(404, "QUESTION_NOT_FOUND", "题目不存在或已下架");
      const idem = body?.idempotencyKey ? String(body.idempotencyKey).slice(0, 80) : null;
      if (idem) {
        const prev = db.prepare(`SELECT correct, answer FROM attempts WHERE child_id = ? AND idempotency_key = ?`).get(child.id, idem) as { correct: number; answer: string } | undefined;
        if (prev) {
          return ok({ correct: prev.correct === 1, detail: "已提交过，结果不变", explanation: q.explanation, correctAnswer: parseJson<any>(q.answer, null), idempotent: true });
        }
      }
      const grade = gradeQuestion({ id: q.id, type: q.type as any, payload: parseJson<any>(q.payload, {}), answer: parseJson<any>(q.answer, null), step: q.step }, body?.answer);
      const now = nowIso();
      tx(() => {
        db.prepare(
          `INSERT INTO attempts (child_id, level_id, question_id, question_version, step, answer, correct, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(child.id, level.id, q.id, q.version, q.step, JSON.stringify(body?.answer ?? null), grade.correct ? 1 : 0, idem, now);
        if (!grade.correct) {
          const existing = db.prepare(`SELECT id FROM wrong_questions WHERE child_id = ? AND question_id = ?`).get(child.id, q.id) as { id: number } | undefined;
          if (existing) {
            db.prepare(`UPDATE wrong_questions SET wrong_count = wrong_count + 1, streak = 0, mastered = 0, last_answer = ?, explanation = ?, updated_at = ? WHERE id = ?`).run(JSON.stringify(body?.answer ?? null), q.explanation, now, existing.id);
          } else {
            db.prepare(
              `INSERT INTO wrong_questions (child_id, question_id, question_version, last_answer, correct_answer, explanation, wrong_count, streak, mastered, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, ?)`,
            ).run(child.id, q.id, q.version, JSON.stringify(body?.answer ?? null), JSON.stringify(parseJson<any>(q.answer, null)), q.explanation, now);
          }
        }
        db.prepare(
          `INSERT INTO level_progress (child_id, level_id, stars, status, updated_at) VALUES (?, ?, 0, 'in_progress', ?)
           ON CONFLICT(child_id, level_id) DO UPDATE SET updated_at = excluded.updated_at`,
        ).run(child.id, level.id, now);
      });
      return ok({ correct: grade.correct, detail: grade.detail, explanation: q.explanation, correctAnswer: parseJson<any>(q.answer, null) });
    }

    m = path.match(/^\/api\/levels\/([a-z0-9-]+)\/complete$/);
    if (m && method === "POST") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(body?.childId));
      const result = completeLevel(child.id, m[1]);
      return ok(result);
    }

    /* ---- 规则模拟（训练岛） ---- */
    if (method === "POST" && path === "/api/sim/classifier") {
      requireParent(req);
      const cats = clampInt(body?.cats, 0, 6, 0);
      const dogs = clampInt(body?.dogs, 0, 6, 0);
      return ok(simulateClassifier(cats, dogs, clampInt(body?.tests, 1, 3, 3)));
    }

    /* ---- 创作工坊 ---- */
    m = path.match(/^\/api\/children\/(\d+)\/projects$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const rows = db.prepare(`SELECT * FROM creative_projects WHERE child_id = ? ORDER BY updated_at DESC`).all(child.id) as any[];
      return ok(
        rows.map((p) => ({
          id: p.id,
          template: p.template,
          title: p.title,
          data: parseJson<any>(p.data, {}),
          createdAt: p.created_at,
          updatedAt: p.updated_at,
          revisions: (db.prepare(`SELECT COUNT(*) AS n FROM creative_revisions WHERE project_id = ?`).get(p.id) as { n: number }).n,
        })),
      );
    }
    if (m && method === "POST") {
      const owner = requireParent(req);
      const child = requireChild(req, owner.id, Number(m[1]));
      const template = String(body?.template ?? "storybook");
      const title = String(body?.title ?? "我的作品").slice(0, 40);
      const now = nowIso();
      const projectId = tx(() => {
        const res = db
          .prepare(`INSERT INTO creative_projects (child_id, template, title, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`)
          .run(child.id, template, title, JSON.stringify(body?.data ?? {}), now, now);
        const id = Number(res.lastInsertRowid);
        db.prepare(
          `INSERT INTO creative_revisions (project_id, revision, data, reason, ai_suggestions, declaration, created_at) VALUES (?, 1, ?, ?, ?, ?, ?)`,
        ).run(id, JSON.stringify(body?.data ?? {}), String(body?.reason ?? "第一次创作"), JSON.stringify(body?.aiSuggestions ?? []), String(body?.declaration ?? ""), now);
        return id;
      });
      evaluateBadges(child.id);
      return ok({ id: projectId }, 201);
    }

    m = path.match(/^\/api\/projects\/(\d+)$/);
    if (m && method === "GET") {
      const owner = requireParent(req);
      const p = db.prepare(`SELECT p.*, c.parent_id FROM creative_projects p JOIN children c ON c.id = p.child_id WHERE p.id = ?`).get(Number(m[1])) as any;
      if (!p || p.parent_id !== owner.id) throw new HttpError(404, "PROJECT_NOT_FOUND", "作品不存在");
      const revisions = db.prepare(`SELECT * FROM creative_revisions WHERE project_id = ? ORDER BY revision DESC`).all(p.id) as any[];
      return ok({
        id: p.id,
        childId: p.child_id,
        template: p.template,
        title: p.title,
        data: parseJson<any>(p.data, {}),
        revisions: revisions.map((r) => ({
          id: r.id,
          revision: r.revision,
          data: parseJson<any>(r.data, {}),
          reason: r.reason,
          aiSuggestions: parseJson<any>(r.ai_suggestions, []),
          declaration: r.declaration,
          createdAt: r.created_at,
        })),
      });
    }
    if (m && method === "PATCH") {
      const owner = requireParent(req);
      const p = db.prepare(`SELECT p.*, c.parent_id FROM creative_projects p JOIN children c ON c.id = p.child_id WHERE p.id = ?`).get(Number(m[1])) as any;
      if (!p || p.parent_id !== owner.id) throw new HttpError(404, "PROJECT_NOT_FOUND", "作品不存在");
      const now = nowIso();
      const maxRev = (db.prepare(`SELECT COALESCE(MAX(revision), 0) AS n FROM creative_revisions WHERE project_id = ?`).get(p.id) as { n: number }).n;
      tx(() => {
        db.prepare(`INSERT INTO creative_revisions (project_id, revision, data, reason, ai_suggestions, declaration, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
          p.id,
          maxRev + 1,
          JSON.stringify(body?.data ?? parseJson<any>(p.data, {})),
          String(body?.reason ?? "修改并保存"),
          JSON.stringify(body?.aiSuggestions ?? []),
          String(body?.declaration ?? ""),
          now,
        );
        db.prepare(`UPDATE creative_projects SET data = ?, title = ?, updated_at = ? WHERE id = ?`).run(
          JSON.stringify(body?.data ?? parseJson<any>(p.data, {})),
          String(body?.title ?? p.title).slice(0, 40),
          now,
          p.id,
        );
      });
      const newBadges = evaluateBadges(p.child_id);
      return ok({ id: p.id, revision: maxRev + 1, newBadges });
    }

    /* ---- AI 服务 ---- */
    if (method === "POST" && path === "/api/ai/creative-draft") {
      const owner = requireParent(req);
      requireChild(req, owner.id, Number(body?.childId));
      if (!rateLimit(`ai:${owner.id}`, 20, 60000)) throw new HttpError(429, "RATE_LIMITED", "AI 调用太频繁，请稍后再试");
      const started = Date.now();
      try {
        const draft = await ai.generateCreativeDraft({
          template: String(body?.template ?? "storybook"),
          role: body?.role,
          scene: body?.scene,
          goal: body?.goal,
          age: body?.age,
        });
        db.prepare(`INSERT INTO ai_logs (kind, provider, status, latency_ms, created_at) VALUES ('creative_draft', ?, 'ok', ?, ?)`).run(ai.provider, Date.now() - started, nowIso());
        return ok(draft);
      } catch (e) {
        const code = (e as Error).message === "AI_NOT_CONFIGURED" ? "AI_NOT_CONFIGURED" : "AI_FAILED";
        db.prepare(`INSERT INTO ai_logs (kind, provider, status, latency_ms, created_at) VALUES ('creative_draft', ?, ?, ?, ?)`).run(ai.provider, code, Date.now() - started, nowIso());
        throw new HttpError(code === "AI_NOT_CONFIGURED" ? 503 : 502, code, code === "AI_NOT_CONFIGURED" ? "真实模型还没有配置，已可继续使用演示模式" : "模型调用失败，请稍后再试或使用演示模式");
      }
    }

    if (method === "POST" && path === "/api/ai/hint") {
      const owner = requireParent(req);
      requireChild(req, owner.id, Number(body?.childId));
      const q = db.prepare(`SELECT prompt, step FROM questions WHERE id = ?`).get(String(body?.questionId ?? "")) as { prompt: string; step: string } | undefined;
      if (!q) throw new HttpError(404, "QUESTION_NOT_FOUND", "题目不存在");
      const hint = await ai.generateHint({ prompt: q.prompt, step: q.step });
      return ok({ hint });
    }

    /* ---- 管理员认证 ---- */
    if (method === "POST" && path === "/api/admin/login") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");
      if (!rateLimit(`admin-login:${req.ip}`, 10, 60000)) throw new HttpError(429, "RATE_LIMITED", "尝试次数太多，请稍后再试");
      const row = db.prepare(`SELECT id, email, name, role, password_hash FROM admins WHERE email = ?`).get(email) as any;
      if (!row || !verifyPassword(password, row.password_hash)) throw new HttpError(401, "BAD_CREDENTIALS", "管理员邮箱或密码不正确");
      const token = createSession("admin", row.id);
      return ok({ admin: { id: row.id, email: row.email, name: row.name, role: row.role } }, 200, { "Set-Cookie": cookieFor(ADMIN_COOKIE, token) });
    }
    if (method === "POST" && path === "/api/admin/logout") {
      destroySession(req.cookies[ADMIN_COOKIE] ?? "");
      return ok({ loggedOut: true }, 200, { "Set-Cookie": cookieFor(ADMIN_COOKIE, "", 0) });
    }
    if (method === "GET" && path === "/api/admin/me") {
      const owner = requireAdmin(req);
      const row = db.prepare(`SELECT id, email, name, role FROM admins WHERE id = ?`).get(owner.id) as any;
      return ok({ admin: row });
    }

    /* ---- 管理员：概览、题目管理 ---- */
    if (method === "GET" && path === "/api/admin/overview") {
      requireAdmin(req);
      const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
      return ok({
        questions: count(`SELECT COUNT(*) AS n FROM questions`),
        published: count(`SELECT COUNT(*) AS n FROM questions WHERE status = 'published'`),
        draft: count(`SELECT COUNT(*) AS n FROM questions WHERE status = 'draft'`),
        archived: count(`SELECT COUNT(*) AS n FROM questions WHERE status = 'archived'`),
        levels: count(`SELECT COUNT(*) AS n FROM levels`),
        parents: count(`SELECT COUNT(*) AS n FROM parents`),
        children: count(`SELECT COUNT(*) AS n FROM children`),
        attempts: count(`SELECT COUNT(*) AS n FROM attempts`),
        aiProvider: ai.provider,
      });
    }

    if (method === "GET" && path === "/api/admin/questions") {
      requireAdmin(req);
      const status = query.get("status");
      const island = query.get("island");
      const rows = db
        .prepare(
          `SELECT q.*, l.title AS level_title, COALESCE(l.island_key, q.island_key) AS island_key, COALESCE(i.name, i2.name) AS island_name
           FROM questions q LEFT JOIN levels l ON l.id = q.level_id
           LEFT JOIN islands i ON i.key = l.island_key
           LEFT JOIN islands i2 ON i2.key = q.island_key
           ORDER BY q.level_id, q.seq`,
        )
        .all() as any[];
      const list = rows
        .filter((r) => (!status || r.status === status) && (!island || r.island_key === island))
        .map((r) => ({ ...adminQuestionView(r), levelTitle: r.level_title, islandKey: r.island_key, islandName: r.island_name, check: machineCheck({ prompt: r.prompt, type: r.type, payload: parseJson<any>(r.payload, {}), answer: parseJson<any>(r.answer, null), explanation: r.explanation }) }));
      return ok(list);
    }

    m = path.match(/^\/api\/admin\/questions\/([a-z0-9-]+)\/review$/);
    if (m && method === "POST") {
      const owner = requireAdmin(req);
      const q = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(m[1]) as unknown as QuestionRow | undefined;
      if (!q) throw new HttpError(404, "QUESTION_NOT_FOUND", "题目不存在");
      const action = String(body?.action ?? "");
      const comment = String(body?.comment ?? "").slice(0, 300);
      const now = nowIso();
      const admin = db.prepare(`SELECT name FROM admins WHERE id = ?`).get(owner.id) as { name: string };
      let next = "";
      if (action === "approve") {
        const check = machineCheck({ prompt: q.prompt, type: q.type, payload: parseJson<any>(q.payload, {}), answer: parseJson<any>(q.answer, null), explanation: q.explanation });
        if (!check.ok) throw new HttpError(400, "MACHINE_CHECK_FAILED", `机检未通过：${check.reasons.join("；")}`);
        next = "published";
      } else if (action === "reject") next = "draft";
      else if (action === "unpublish") next = "archived";
      else throw new HttpError(400, "BAD_ACTION", "未知的审核动作");
      tx(() => {
        db.prepare(`UPDATE questions SET status = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`).run(next, admin.name, now, now, q.id);
        db.prepare(`INSERT INTO content_reviews (question_id, version, reviewer, action, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)`).run(q.id, q.version, admin.name, action, comment, now);
      });
      return ok({ id: q.id, status: next });
    }

    m = path.match(/^\/api\/admin\/questions\/([a-z0-9-]+)$/);
    if (m && method === "PATCH") {
      const owner = requireAdmin(req);
      const q = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(m[1]) as unknown as QuestionRow | undefined;
      if (!q) throw new HttpError(404, "QUESTION_NOT_FOUND", "题目不存在");
      const payload = body?.payload ?? parseJson<any>(q.payload, {});
      const answer = body?.answer ?? parseJson<any>(q.answer, null);
      const prompt = body?.prompt ?? q.prompt;
      const explanation = body?.explanation ?? q.explanation;
      const check = machineCheck({ prompt, type: q.type, payload, answer, explanation });
      if (!check.ok) throw new HttpError(400, "MACHINE_CHECK_FAILED", `机检未通过：${check.reasons.join("；")}`);
      const now = nowIso();
      tx(() => {
        db.prepare(`INSERT INTO question_versions (question_id, version, prompt, payload, answer, explanation, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
          q.id, q.version, q.prompt, q.payload, q.answer, q.explanation, q.status, now,
        );
        db.prepare(`UPDATE questions SET prompt = ?, payload = ?, answer = ?, explanation = ?, version = version + 1, status = 'draft', updated_at = ? WHERE id = ?`).run(
          prompt, JSON.stringify(payload), JSON.stringify(answer), explanation, now, q.id,
        );
      });
      return ok({ id: q.id, version: q.version + 1, status: "draft" });
    }

    if (method === "POST" && path === "/api/admin/questions/generate") {
      const owner = requireAdmin(req);
      if (!rateLimit(`gen:${owner.id}`, 10, 60000)) throw new HttpError(429, "RATE_LIMITED", "生成太频繁，请稍后再试");
      const island = String(body?.island ?? "know");
      const topic = body?.topic ? String(body.topic).slice(0, 40) : undefined;
      const count = clampInt(body?.count, 1, 5, 2);
      const started = Date.now();
      let drafts;
      try {
        drafts = await ai.generateQuestions({ island, topic, count });
      } catch (e) {
        const code = (e as Error).message === "AI_NOT_CONFIGURED" ? "AI_NOT_CONFIGURED" : "AI_FAILED";
        db.prepare(`INSERT INTO ai_logs (kind, provider, status, latency_ms, created_at) VALUES ('generate_questions', ?, ?, ?, ?)`).run(ai.provider, code, Date.now() - started, nowIso());
        throw new HttpError(code === "AI_NOT_CONFIGURED" ? 503 : 502, code, code === "AI_NOT_CONFIGURED" ? "真实模型还没有配置，请先在服务端环境变量中设置，或继续使用演示模式" : "模型调用失败，请稍后再试或切换演示模式");
      }
      const now = nowIso();
      const created: any[] = [];
      for (const [i, d] of drafts.entries()) {
        const id = `ai-${Date.now().toString(36)}-${i}`;
        const check = machineCheck(d);
        db.prepare(
          `INSERT INTO questions (id, level_id, step, seq, type, difficulty, prompt, payload, answer, explanation, version, status, source_type, island_key, source, created_at, updated_at)
           VALUES (?, '', 'observe', 0, ?, 1, ?, ?, ?, ?, 1, 'draft', 'ai_generated', ?, ?, ?, ?)`,
        ).run(id, d.type, d.prompt, JSON.stringify(d.payload), JSON.stringify(d.answer), d.explanation, island, `AI 生成（${ai.provider}）`, now, now);
        created.push({ id, ...d, check });
      }
      db.prepare(`INSERT INTO ai_logs (kind, provider, status, latency_ms, created_at) VALUES ('generate_questions', ?, 'ok', ?, ?)`).run(ai.provider, Date.now() - started, nowIso());
      return ok({ created, provider: ai.provider });
    }

    if (method === "POST" && path === "/api/admin/questions/import") {
      requireAdmin(req);
      const list = Array.isArray(body?.questions) ? body.questions : [];
      if (!list.length) throw new HttpError(400, "EMPTY_IMPORT", "没有可导入的题目");
      const now = nowIso();
      const created: string[] = [];
      const errors: { index: number; reasons: string[] }[] = [];
      list.forEach((q: any, idx: number) => {
        const check = machineCheck(q);
        if (!check.ok || !q.id || !q.levelId) {
          errors.push({ index: idx, reasons: check.ok ? ["缺少 id 或 levelId"] : check.reasons });
          return;
        }
        if (db.prepare(`SELECT 1 FROM questions WHERE id = ?`).get(q.id)) {
          errors.push({ index: idx, reasons: ["题目 id 已存在"] });
          return;
        }
        db.prepare(
          `INSERT INTO questions (id, level_id, step, seq, type, difficulty, prompt, payload, answer, explanation, version, status, source_type, source, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'draft', ?, ?, ?, ?)`,
        ).run(q.id, q.levelId, q.step ?? "observe", Number(q.seq ?? 0), q.type, Number(q.difficulty ?? 1), q.prompt, JSON.stringify(q.payload), JSON.stringify(q.answer), q.explanation ?? "", q.sourceType ?? "imported", q.source ?? "JSON 导入", now, now);
        created.push(q.id);
      });
      return ok({ created, errors });
    }

    if (method === "GET" && path === "/api/admin/questions/export") {
      requireAdmin(req);
      const rows = db.prepare(`SELECT * FROM questions ORDER BY level_id, seq`).all() as unknown as QuestionRow[];
      return ok(rows.map(adminQuestionView));
    }

    if (method === "GET" && path === "/api/admin/reviews") {
      requireAdmin(req);
      const rows = db.prepare(`SELECT * FROM content_reviews ORDER BY id DESC LIMIT 50`).all() as any[];
      return ok(rows);
    }

    /* ---- 教师端：课堂合作挑战（第二阶段） ---- */
    if (method === "POST" && path === "/api/teacher/register") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");
      const name = String(body?.name ?? "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "BAD_EMAIL", "请输入正确的邮箱地址");
      if (password.length < 8) throw new HttpError(400, "WEAK_PASSWORD", "密码至少需要 8 位");
      if (!name) throw new HttpError(400, "BAD_NAME", "请填写教师称呼");
      if (!rateLimit(`teacher-register:${req.ip}`, 10, 60000)) throw new HttpError(429, "RATE_LIMITED", "操作太快了，请稍后再试");
      if (db.prepare(`SELECT 1 FROM teachers WHERE email = ?`).get(email)) throw new HttpError(409, "EMAIL_TAKEN", "这个邮箱已经注册过了");
      const res = db.prepare(`INSERT INTO teachers (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)`).run(email, hashPassword(password), name, nowIso());
      const teacherId = Number(res.lastInsertRowid);
      const token = createSession("teacher", teacherId);
      return ok({ teacher: { id: teacherId, email, name } }, 201, { "Set-Cookie": cookieFor(TEACHER_COOKIE, token) });
    }

    if (method === "POST" && path === "/api/teacher/login") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");
      if (!rateLimit(`teacher-login:${req.ip}:${email}`, 10, 60000)) throw new HttpError(429, "RATE_LIMITED", "尝试次数太多，请稍后再试");
      const row = db.prepare(`SELECT id, email, name, password_hash FROM teachers WHERE email = ?`).get(email) as any;
      if (!row || !verifyPassword(password, row.password_hash)) throw new HttpError(401, "BAD_CREDENTIALS", "邮箱或密码不正确");
      const token = createSession("teacher", row.id);
      return ok({ teacher: { id: row.id, email: row.email, name: row.name } }, 200, { "Set-Cookie": cookieFor(TEACHER_COOKIE, token) });
    }

    if (method === "POST" && path === "/api/teacher/logout") {
      destroySession(req.cookies[TEACHER_COOKIE] ?? "");
      return ok({ loggedOut: true }, 200, { "Set-Cookie": cookieFor(TEACHER_COOKIE, "", 0) });
    }

    if (method === "GET" && path === "/api/teacher/me") {
      const owner = requireTeacher(req);
      const row = db.prepare(`SELECT id, email, name FROM teachers WHERE id = ?`).get(owner.id) as any;
      return ok({ teacher: row });
    }

    if (method === "GET" && path === "/api/teacher/rooms") {
      const owner = requireTeacher(req);
      const rows = db.prepare(`SELECT * FROM rooms WHERE teacher_id = ? ORDER BY id DESC`).all(owner.id) as any[];
      return ok(rows.map((room) => roomView(room)));
    }

    if (method === "POST" && path === "/api/teacher/rooms") {
      const owner = requireTeacher(req);
      const name = String(body?.name ?? "").trim().slice(0, 30) || "AI 素养合作课";
      const now = nowIso();
      const code = makeRoomCode();
      const roomId = tx(() => {
        const res = db.prepare(`INSERT INTO rooms (teacher_id, code, name, status, created_at) VALUES (?, ?, ?, 'waiting', ?)`).run(owner.id, code, name, now);
        const id = Number(res.lastInsertRowid);
        const groupNames = ["红队", "蓝队", "绿队", "黄队"];
        const groupCount = clampInt(body?.groupCount, 2, 6, 4);
        const insGroup = db.prepare(`INSERT INTO room_groups (room_id, name, color, sort) VALUES (?, ?, ?, ?)`);
        for (let i = 0; i < groupCount; i++) insGroup.run(id, groupNames[i] ?? `第 ${i + 1} 组`, GROUP_COLORS[i % GROUP_COLORS.length], i + 1);
        return id;
      });
      return ok(roomView(db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(roomId)), 201);
    }

    m = path.match(/^\/api\/teacher\/rooms\/(\d+)$/);
    if (m && method === "GET") {
      const owner = requireTeacher(req);
      return ok(roomView(ownedRoom(owner.id, Number(m[1]))));
    }
    if (m && method === "PATCH") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      if (body?.allowSelfJoin !== undefined) {
        db.prepare(`UPDATE rooms SET allow_self_join = ? WHERE id = ?`).run(body.allowSelfJoin ? 1 : 0, room.id);
      }
      return ok(roomView(db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(room.id)));
    }
    if (m && method === "DELETE") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      tx(() => {
        db.prepare(`DELETE FROM room_members WHERE room_id = ?`).run(room.id);
        db.prepare(`DELETE FROM room_groups WHERE room_id = ?`).run(room.id);
        db.prepare(`DELETE FROM rooms WHERE id = ?`).run(room.id);
      });
      return ok({ deleted: true });
    }

    m = path.match(/^\/api\/teacher\/rooms\/(\d+)\/(start|end)$/);
    if (m && method === "POST") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      const now = nowIso();
      if (m[2] === "start") {
        db.prepare(`UPDATE rooms SET status = 'active', started_at = COALESCE(started_at, ?), ended_at = NULL WHERE id = ?`).run(now, room.id);
      } else {
        db.prepare(`UPDATE rooms SET status = 'ended', ended_at = ? WHERE id = ?`).run(now, room.id);
      }
      return ok(roomView(db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(room.id)));
    }

    m = path.match(/^\/api\/teacher\/rooms\/(\d+)\/groups$/);
    if (m && method === "POST") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      const name = String(body?.name ?? "").trim().slice(0, 12);
      if (!name) throw new HttpError(400, "BAD_GROUP", "请填写小组名称");
      const count = (db.prepare(`SELECT COUNT(*) AS n FROM room_groups WHERE room_id = ?`).get(room.id) as { n: number }).n;
      if (count >= 8) throw new HttpError(400, "TOO_MANY_GROUPS", "最多 8 个小组");
      db.prepare(`INSERT INTO room_groups (room_id, name, color, sort) VALUES (?, ?, ?, ?)`).run(room.id, name, GROUP_COLORS[count % GROUP_COLORS.length], count + 1);
      return ok(roomView(db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(room.id)), 201);
    }

    m = path.match(/^\/api\/teacher\/rooms\/(\d+)\/members$/);
    if (m && method === "POST") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      const nickname = String(body?.nickname ?? "").trim().slice(0, 12);
      const groupId = Number(body?.groupId);
      if (!nickname) throw new HttpError(400, "BAD_NICKNAME", "请填写学生昵称（请使用昵称，不要填真实姓名）");
      const group = db.prepare(`SELECT id FROM room_groups WHERE id = ? AND room_id = ?`).get(groupId, room.id);
      if (!group) throw new HttpError(400, "BAD_GROUP", "请选择这个房间里的一个小组");
      const res = db.prepare(`INSERT INTO room_members (room_id, group_id, nickname, completed, joined_at) VALUES (?, ?, ?, 0, ?)`).run(room.id, groupId, nickname, nowIso());
      return ok({ id: Number(res.lastInsertRowid) }, 201);
    }

    m = path.match(/^\/api\/teacher\/rooms\/(\d+)\/members\/(\d+)$/);
    if (m && method === "PATCH") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      const member = db.prepare(`SELECT * FROM room_members WHERE id = ? AND room_id = ?`).get(Number(m[2]), room.id) as any;
      if (!member) throw new HttpError(404, "MEMBER_NOT_FOUND", "找不到这个学生");
      const completed = body?.completed === undefined ? member.completed : body.completed ? 1 : 0;
      const groupId = body?.groupId === undefined ? member.group_id : Number(body.groupId);
      db.prepare(`UPDATE room_members SET completed = ?, group_id = ? WHERE id = ?`).run(completed, groupId, member.id);
      return ok(roomView(db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(room.id)));
    }
    if (m && method === "DELETE") {
      const owner = requireTeacher(req);
      const room = ownedRoom(owner.id, Number(m[1]));
      db.prepare(`DELETE FROM room_members WHERE id = ? AND room_id = ?`).run(Number(m[2]), room.id);
      return ok(roomView(db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(room.id)));
    }

    m = path.match(/^\/api\/room\/([A-Z0-9]{4})$/);
    if (m && method === "GET") {
      const room = db.prepare(`SELECT * FROM rooms WHERE code = ?`).get(m[1]) as any;
      if (!room) throw new HttpError(404, "ROOM_NOT_FOUND", "没有找到这个房间码");
      const view = roomView(room);
      return ok({ name: view.name, code: view.code, status: view.status, allowSelfJoin: view.allowSelfJoin, groups: view.groups, totals: view.totals, teacher: undefined });
    }

    /* ---- 学生端：自助加入课堂 ---- */
    m = path.match(/^\/api\/room\/([A-Z0-9]{4})\/join$/);
    if (m && method === "POST") {
      const room = roomByCode(m[1]);
      if (!rateLimit(`room-join:${req.ip}`, 30, 60000)) throw new HttpError(429, "RATE_LIMITED", "操作太快了，请稍等一下再试");
      if (room.status === "ended") throw new HttpError(400, "ROOM_ENDED", "这节课堂已经结束啦，谢谢你的参与");
      const nickname = String(body?.nickname ?? "").trim().slice(0, 12);
      if (!nickname) throw new HttpError(400, "BAD_NICKNAME", "请填写昵称（不要填真实姓名）");

      const existing = db.prepare(`SELECT * FROM room_members WHERE room_id = ? AND nickname = ?`).get(room.id, nickname) as any;
      if (existing) {
        let token = existing.student_token as string | null;
        if (!token) {
          token = studentToken();
          db.prepare(`UPDATE room_members SET student_token = ? WHERE id = ?`).run(token, existing.id);
        }
        return ok(joinResult(room, { ...existing, student_token: token }, true));
      }

      if (room.allow_self_join === 0) throw new HttpError(403, "SELF_JOIN_DISABLED", "老师暂时关闭了自助加入，请举手告诉老师");
      const total = (db.prepare(`SELECT COUNT(*) AS n FROM room_members WHERE room_id = ?`).get(room.id) as { n: number }).n;
      if (total >= MAX_ROOM_MEMBERS) throw new HttpError(400, "ROOM_FULL", "这个房间已经超过 60 人啦，请举手告诉老师");

      let groupId: number;
      if (body?.groupId === undefined || body?.groupId === null || body?.groupId === "") {
        const first = db.prepare(`SELECT id FROM room_groups WHERE room_id = ? ORDER BY sort, id LIMIT 1`).get(room.id) as { id: number } | undefined;
        if (!first) throw new HttpError(400, "NO_GROUP", "这个房间还没有分好小组，请稍后再试");
        groupId = first.id;
      } else {
        groupId = Number(body.groupId);
        const group = db.prepare(`SELECT id FROM room_groups WHERE id = ? AND room_id = ?`).get(groupId, room.id);
        if (!group) throw new HttpError(400, "BAD_GROUP", "请选择这个房间里的一个小组");
      }

      const token = studentToken();
      const res = db
        .prepare(`INSERT INTO room_members (room_id, group_id, nickname, completed, joined_at, student_token, self_joined) VALUES (?, ?, ?, 0, ?, ?, 1)`)
        .run(room.id, groupId, nickname, nowIso(), token);
      const member = db.prepare(`SELECT * FROM room_members WHERE id = ?`).get(Number(res.lastInsertRowid)) as any;
      return ok(joinResult(room, member, false), 201);
    }

    m = path.match(/^\/api\/room\/([A-Z0-9]{4})\/me$/);
    if (m && method === "GET") {
      const room = roomByCode(m[1]);
      const member = studentMember(room, String(req.query.get("token") ?? "").trim());
      return ok(studentMeView(room, member));
    }

    m = path.match(/^\/api\/room\/([A-Z0-9]{4})\/me\/complete$/);
    if (m && method === "POST") {
      const room = roomByCode(m[1]);
      if (room.status === "ended") throw new HttpError(400, "ROOM_ENDED", "这节课堂已经结束啦，谢谢你的参与");
      const member = studentMember(room, String(body?.token ?? req.query.get("token") ?? "").trim());
      db.prepare(`UPDATE room_members SET completed = 1 WHERE id = ?`).run(member.id);
      return ok(studentMeView(room, { ...member, completed: 1 }));
    }

    return fail(404, "NOT_FOUND", "接口不存在");
  } catch (e) {
    if (e instanceof HttpError) return fail(e.status, e.code, e.message);
    console.error("[api] unexpected error", e);
    return fail(500, "INTERNAL", "服务器开小差了，请稍后再试");
  }
}

function childView(c: ChildRow) {
  return {
    id: c.id,
    nickname: c.nickname,
    grade: c.grade,
    avatar: c.avatar,
    dailyLimitMin: c.daily_limit_min,
    readAloud: c.read_aloud === 1,
    ageBand: parseAgeBand(c.age_band) ?? bandForGrade(c.grade),
  };
}
function cookieFor(name: string, value: string, overrideMaxAge?: number) {
  const maxAge = overrideMaxAge ?? (value ? 30 * 24 * 3600 : 0);
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
function clampInt(v: any, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
function parsePeriod(v: string | null): Period {
  return v === "month" || v === "all" ? v : "week";
}
function stepLabel(step: string): string {
  return { observe: "观察", predict: "预测", try: "尝试", explain: "解释" }[step] ?? step;
}
void periodStart;
