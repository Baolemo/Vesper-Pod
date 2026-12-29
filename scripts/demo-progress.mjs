// 为演示账号生成一些真实学习记录（通过 API 提交，非直接改库）
// 运行：node scripts/demo-progress.mjs  （需服务已启动）
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8788";
const CONTENT = resolve(import.meta.dirname, "..", "content");

let cookie = "";
async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = res.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  return res.json();
}

function loadQuestions(island) {
  const file = JSON.parse(readFileSync(resolve(CONTENT, `${island}.json`), "utf8"));
  return { levels: file.levels, questions: new Map(file.questions.map((q) => [q.id, q])) };
}

const login = await call("POST", "/api/auth/login", { email: "parent@demo.local", password: "Demo1234!" });
if (!login.ok) throw new Error("登录失败");
const children = (await call("GET", "/api/children")).data;

const plan = [
  { child: 0, island: "know", levels: ["know-l1", "know-l2", "know-l3", "know-l4", "know-l5"], fail: [] },
  { child: 0, island: "data", levels: ["data-l1", "data-l2", "data-l3", "data-l4"], fail: ["data-l3-try"] },
  { child: 0, island: "train", levels: ["train-l1", "train-l2"], fail: [] },
  { child: 1, island: "know", levels: ["know-l1"], fail: ["know-l1-try"] },
];

for (const item of plan) {
  const child = children[item.child];
  const { levels, questions } = loadQuestions(item.island);
  for (const levelId of item.levels) {
    const level = levels.find((l) => l.id === levelId);
    if (!level) continue;
    for (const step of level.steps) {
      const q = questions.get(step.questionId);
      const wrong = item.fail.includes(q.id);
      const answer = wrong ? (Array.isArray(q.answer) ? ["错误的答案"] : typeof q.answer === "object" ? {} : "错误的答案") : q.answer;
      if (q.type === "sim_train") {
        const base = wrong ? { cats: 4, dogs: 0 } : { cats: 4, dogs: 4 };
        const achieved = base.cats === 0 || base.dogs === 0 ? 42 : 88;
        await call("POST", `/api/levels/${levelId}/attempts`, {
          childId: child.id,
          questionId: q.id,
          answer: { selected: [0, 1, 2, 3, 4, 5, 6, 7], achieved },
          idempotencyKey: `demo-${child.id}-${q.id}`,
        });
      } else {
        await call("POST", `/api/levels/${levelId}/attempts`, { childId: child.id, questionId: q.id, answer, idempotencyKey: `demo-${child.id}-${q.id}` });
      }
    }
    const done = await call("POST", `/api/levels/${levelId}/complete`, { childId: child.id });
    console.log("完成", child.nickname, levelId, done.data?.stars ?? done.error?.message);
  }
}

// 让其中一道错题完成一次复练（连续答对 1 / 2）
const wrongs = (await call("GET", `/api/children/${children[0].id}/wrong-questions`)).data;
if (wrongs?.length) {
  const target = wrongs[0];
  let answer = null;
  for (const i of ["know", "data", "train", "talk", "detect", "create"]) {
    const q = loadQuestions(i).questions.get(target.questionId);
    if (q) { answer = q.answer; break; }
  }
  if (answer !== null) {
    const r = await call("POST", `/api/wrong-questions/${target.id}/retry`, { answer });
    console.log("复练", target.questionId, r.data?.correct, "streak", r.data?.streak);
  }
}
for (let i = 0; i < 8; i++) await call("POST", `/api/children/${children[0].id}/heartbeat`, { seconds: 120 });
for (let i = 0; i < 3; i++) await call("POST", `/api/children/${children[1].id}/heartbeat`, { seconds: 120 });
console.log("演示进度生成完成");
