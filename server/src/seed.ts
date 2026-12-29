import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getDb, nowIso, parseJson } from "./db.ts";
import { hashPassword } from "./auth.ts";

const CONTENT_DIR = resolve(import.meta.dirname, "..", "..", "content");
const ISLANDS = ["know", "data", "train", "talk", "detect", "create"];

const BADGES = [
  { code: "first_level", name: "初探启明舱", description: "完成第 1 个关卡", rule: "completed_levels >= 1" },
  { code: "explorer_6", name: "六岛探险家", description: "六座岛都至少完成 1 关", rule: "islands_with_level >= 6" },
  { code: "review_master", name: "错题克星", description: "连续 2 次复练正确，掌握 3 道错题", rule: "mastered_wrong >= 3" },
  { code: "eye_of_truth", name: "火眼金睛", description: "辨别岛完成 3 个关卡", rule: "detect_levels >= 3" },
  { code: "creator", name: "创意小作家", description: "保存 3 个创作版本", rule: "creative_revisions >= 3" },
  { code: "trainer", name: "训练小达人", description: "完成训练岛全部 6 关", rule: "train_levels >= 6" },
];

function readJson(name: string): any {
  return JSON.parse(readFileSync(resolve(CONTENT_DIR, name), "utf8"));
}

export function seedContent(): { levels: number; questions: number } {
  const db = getDb();
  const now = nowIso();
  const meta = readJson("meta.json");

  const insIsland = db.prepare(
    `INSERT INTO islands (key, name, scene, tagline, ability, color, icon, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET name=excluded.name, scene=excluded.scene, tagline=excluded.tagline, ability=excluded.ability, color=excluded.color, icon=excluded.icon, sort=excluded.sort`,
  );
  meta.islands.forEach((isl: any, i: number) =>
    insIsland.run(isl.key, isl.name, isl.scene, isl.tagline, isl.ability, isl.color, isl.icon, i + 1),
  );

  const insInd = db.prepare(
    `INSERT INTO indicators (code, dimension, name, primary_req, sort) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET dimension=excluded.dimension, name=excluded.name, primary_req=excluded.primary_req, sort=excluded.sort`,
  );
  meta.indicators.forEach((ind: any, i: number) => insInd.run(ind.code, ind.dimension, ind.name, ind.primary_req, i + 1));

  const insLevel = db.prepare(
    `INSERT INTO levels (id, island_key, seq, title, summary, knowledge_points, indicators, minutes, status, steps)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET seq=excluded.seq, title=excluded.title, summary=excluded.summary,
       knowledge_points=excluded.knowledge_points, indicators=excluded.indicators, minutes=excluded.minutes, steps=excluded.steps`,
  );
  const hasQ = db.prepare(`SELECT id, prompt, payload, answer, explanation, version, status FROM questions WHERE id = ?`);
  const snapQ = db.prepare(`INSERT INTO question_versions (question_id, version, prompt, payload, answer, explanation, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const updateQ = db.prepare(`UPDATE questions SET prompt = ?, payload = ?, answer = ?, explanation = ?, version = ?, updated_at = ? WHERE id = ?`);
  const insQ = db.prepare(
    `INSERT INTO questions (id, level_id, step, seq, type, difficulty, prompt, payload, answer, explanation, version, status, source_type, source, reviewed_by, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  let levelCount = 0;
  let questionCount = 0;
  const done: string[] = [];
  for (const island of ISLANDS) {
    const file = readJson(`${island}.json`);
    for (const lv of file.levels) {
      insLevel.run(
        lv.id, lv.islandKey, lv.seq, lv.title, lv.summary, JSON.stringify(lv.knowledgePoints), JSON.stringify(lv.indicators), lv.minutes, lv.status ?? "published", JSON.stringify(lv.steps),
      );
      levelCount++;
    }
    for (const q of file.questions) {
      const existing = hasQ.get(q.id) as { prompt: string; payload: string; answer: string; explanation: string; version: number; status: string } | undefined;
      if (existing) {
        const payloadStr = JSON.stringify(q.payload);
        const answerStr = JSON.stringify(q.answer);
        if (existing.prompt !== q.prompt || existing.payload !== payloadStr || existing.answer !== answerStr || existing.explanation !== (q.explanation ?? "")) {
          snapQ.run(q.id, existing.version, existing.prompt, existing.payload, existing.answer, existing.explanation, existing.status, now);
          updateQ.run(q.prompt, payloadStr, answerStr, q.explanation ?? "", existing.version + 1, now, q.id);
        }
        done.push(q.id);
        continue;
      }
      insQ.run(
        q.id, q.levelId, q.step, q.seq, q.type, q.difficulty ?? 1, q.prompt, JSON.stringify(q.payload), JSON.stringify(q.answer), q.explanation ?? "", q.version ?? 1, q.status ?? "published", q.sourceType ?? "original", "启明舱原创", "系统种子", now, now, now,
      );
      questionCount++;
    }
  }

  const insBadge = db.prepare(
    `INSERT INTO badges (code, name, description, rule) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET name=excluded.name, description=excluded.description, rule=excluded.rule`,
  );
  for (const b of BADGES) insBadge.run(b.code, b.name, b.description, b.rule);

  db.prepare(`INSERT INTO meta (key, value) VALUES ('content_seeded_at', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(now);
  return { levels: levelCount, questions: questionCount };
}

export function seedDemoAccounts(): { parentId: number; adminId: number } {
  const db = getDb();
  const now = nowIso();
  let parent = db.prepare(`SELECT id FROM parents WHERE email = ?`).get("parent@demo.local") as { id: number } | undefined;
  if (!parent) {
    const res = db
      .prepare(`INSERT INTO parents (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)`)
      .run("parent@demo.local", hashPassword("Demo1234!"), "小满妈妈", now);
    const parentId = Number(res.lastInsertRowid);
    db.prepare(`INSERT INTO consents (parent_id, version, agreed_at, items) VALUES (?, ?, ?, ?)`).run(parentId, "2026-12", now, JSON.stringify(["已阅读并同意儿童个人信息保护规则", "已确认是孩子的监护人"]));
    const insChild = db.prepare(`INSERT INTO children (parent_id, nickname, grade, avatar, daily_limit_min, read_aloud, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    insChild.run(parentId, "小满", 3, "sprout", 30, 1, now);
    insChild.run(parentId, "小禾", 1, "sprout", 20, 1, now);
    parent = { id: parentId };
  }
  let teacher = db.prepare(`SELECT id FROM teachers WHERE email = ?`).get("teacher@demo.local") as { id: number } | undefined;
  if (!teacher) {
    const res = db.prepare(`INSERT INTO teachers (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)`).run("teacher@demo.local", hashPassword("Teacher1234!"), "王老师", now);
    teacher = { id: Number(res.lastInsertRowid) };
  }
  let admin = db.prepare(`SELECT id FROM admins WHERE email = ?`).get("admin@demo.local") as { id: number } | undefined;
  if (!admin) {
    const res = db.prepare(`INSERT INTO admins (email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?)`).run("admin@demo.local", hashPassword("Admin1234!"), "内容管理员", "admin", now);
    admin = { id: Number(res.lastInsertRowid) };
  }
  return { parentId: parent.id, adminId: admin.id };
}

export function seedAll(): { levels: number; questions: number } {
  const c = seedContent();
  seedDemoAccounts();
  return c;
}

const isMain = process.argv[1] && resolve(process.argv[1]).replace(/\\/g, "/").endsWith("server/src/seed.ts");
if (isMain) {
  const c = seedAll();
  const db = getDb();
  const qTotal = (db.prepare(`SELECT COUNT(*) AS n FROM questions`).get() as { n: number }).n;
  const lTotal = (db.prepare(`SELECT COUNT(*) AS n FROM levels`).get() as { n: number }).n;
  console.log(`seed 完成：关卡 ${lTotal} 个，题目 ${qTotal} 道（本次新增 ${c.questions} 道）`);
  console.log("演示家长：parent@demo.local / Demo1234!；演示管理员：admin@demo.local / Admin1234!；演示教师：teacher@demo.local / Teacher1234!");
  void parseJson;
}
