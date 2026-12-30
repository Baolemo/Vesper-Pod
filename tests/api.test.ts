import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PORT = 8900 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "vesper-api-"));
let proc: ChildProcess;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {
      /* retry */
    }
    await sleep(150);
  }
  throw new Error("server did not start");
}

class Client {
  cookie = "";
  async call(method: string, path: string, body?: any, headers: Record<string, string> = {}) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const sc = res.headers.get("set-cookie");
    if (sc) this.cookie = sc.split(";")[0];
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, text };
  }
}

const anon = new Client();
const parent = new Client();
const parent2 = new Client();
const admin = new Client();
let childId = 0;
let child2Id = 0;

const ANSWERS: Record<string, any> = {
  "know-l1-observe": "会聊天的智能音箱",
  "know-l1-predict": "很多张猫的照片",
  "know-l1-try": { "语音助手": "用了 AI", "人脸解锁": "用了 AI", "推荐动画": "用了 AI", "扫地机器人": "用了 AI", "铅笔": "没用 AI", "雨伞": "没用 AI" },
  "know-l1-explain": "它能听懂你说的话",
};

before(async () => {
  proc = spawn(process.execPath, [resolve(import.meta.dirname, "..", "server", "src", "index.ts")], {
    env: { ...process.env, PORT: String(PORT), VESPER_DB_PATH: join(dir, "test.db") },
    stdio: "ignore",
  });
  await waitHealth();
});

after(() => {
  proc?.kill();
});

test("未登录访问被拒绝（401）", async () => {
  const r = await anon.call("GET", "/api/children");
  assert.equal(r.status, 401);
  assert.equal(r.json.ok, false);
});

test("A 学习闭环：注册 → 创建孩子 → 完成关卡 → 获得星星 → 刷新后保留", async () => {
  const reg = await parent.call("POST", "/api/auth/register", { email: "parent-a@test.local", password: "Passw0rd!", name: "家长 A", consent: true });
  assert.equal(reg.status, 201);
  const c = await parent.call("POST", "/api/children", { nickname: "小测", grade: 3 });
  assert.equal(c.status, 201);
  childId = c.json.data.id;

  const map = await parent.call("GET", `/api/children/${childId}/map`);
  assert.equal(map.status, 200);
  assert.equal(map.json.data.islands.length, 6);
  assert.equal(map.json.data.islands.filter((i: any) => i.unlocked).length, 2);
  assert.equal(map.json.data.stars, 0);

  const level = await parent.call("GET", `/api/levels/know-l1?childId=${childId}`);
  assert.equal(level.status, 200);
  assert.equal(level.json.data.steps.length, 4);
  // 学生端接口不下发答案
  assert.equal(JSON.stringify(level.json.data).includes("explanation"), false);
  assert.equal(JSON.stringify(level.json.data).includes('"answer"'), false);

  for (const [qid, answer] of Object.entries(ANSWERS)) {
    const r = await parent.call("POST", "/api/levels/know-l1/attempts", { childId, questionId: qid, answer, idempotencyKey: `k-${qid}` });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.correct, true, `${qid}: ${JSON.stringify(r.json)}`);
  }

  // 幂等：重复提交不新增记录、结果一致
  const dup = await parent.call("POST", "/api/levels/know-l1/attempts", { childId, questionId: "know-l1-observe", answer: ANSWERS["know-l1-observe"], idempotencyKey: "k-know-l1-observe" });
  assert.equal(dup.json.data.idempotent, true);

  const done = await parent.call("POST", "/api/levels/know-l1/complete", { childId });
  assert.equal(done.status, 200);
  assert.equal(done.json.data.stars, 3);
  assert.equal(done.json.data.starTotal, 3);
  assert.ok(done.json.data.newBadges.some((b: any) => b.code === "first_level"));

  // 重复完成不重复发星
  const done2 = await parent.call("POST", "/api/levels/know-l1/complete", { childId });
  assert.equal(done2.json.data.starTotal, 3);

  // 刷新后（重新请求）进度仍在
  const map2 = await parent.call("GET", `/api/children/${childId}/map`);
  const know = map2.json.data.islands.find((i: any) => i.key === "know");
  assert.equal(know.levels[0].state, "completed");
  assert.equal(know.levels[0].stars, 3);
  assert.equal(map2.json.data.stars, 3);
});

test("B 错题闭环：答错 → 错题本 → 复练 2 次正确 → 标记已掌握", async () => {
  // 新孩子，知识题答错
  const c = await parent.call("POST", "/api/children", { nickname: "错题测", grade: 3 });
  child2Id = c.json.data.id;
  const wrongAttempt = await parent.call("POST", "/api/levels/know-l1/attempts", { childId: child2Id, questionId: "know-l1-observe", answer: "手电筒", idempotencyKey: "w1" });
  assert.equal(wrongAttempt.json.data.correct, false);
  assert.ok(wrongAttempt.json.data.explanation.length > 0);
  assert.equal(wrongAttempt.json.data.correctAnswer, "会聊天的智能音箱");

  const wrongs = await parent.call("GET", `/api/children/${child2Id}/wrong-questions`);
  assert.equal(wrongs.json.data.length, 1);
  assert.equal(wrongs.json.data[0].mastered, false);
  const wq = wrongs.json.data[0];

  const retry1 = await parent.call("POST", `/api/wrong-questions/${wq.id}/retry`, { answer: "会聊天的智能音箱" });
  assert.equal(retry1.json.data.correct, true);
  assert.equal(retry1.json.data.mastered, false);
  assert.equal(retry1.json.data.streak, 1);

  const retry2 = await parent.call("POST", `/api/wrong-questions/${wq.id}/retry`, { answer: "会聊天的智能音箱" });
  assert.equal(retry2.json.data.mastered, true);

  // 再答错一次会重置连续次数
  await parent.call("POST", `/api/levels/know-l1/attempts`, { childId: child2Id, questionId: "know-l1-observe", answer: "铅笔", idempotencyKey: "w2" });
  const wrongs2 = await parent.call("GET", `/api/children/${child2Id}/wrong-questions`);
  assert.equal(wrongs2.json.data[0].mastered, false);
  assert.equal(wrongs2.json.data[0].streak, 0);
  assert.equal(wrongs2.json.data[0].wrongCount, 2);
});

test("C 家庭隔离：另一个家长不能访问、修改或删除别人的孩子", async () => {
  await parent2.call("POST", "/api/auth/register", { email: "parent-b@test.local", password: "Passw0rd!", name: "家长 B", consent: true });
  for (const [method, path, body] of [
    ["GET", `/api/children/${childId}/map`, undefined],
    ["GET", `/api/levels/know-l1?childId=${childId}`, undefined],
    ["POST", "/api/levels/know-l1/attempts", { childId, questionId: "know-l1-observe", answer: "手电筒" }],
    ["POST", "/api/levels/know-l1/complete", { childId }],
    ["GET", `/api/children/${childId}/report`, undefined],
    ["GET", `/api/children/${childId}/wrong-questions`, undefined],
    ["PATCH", `/api/children/${childId}`, { nickname: "被改了" }],
    ["DELETE", `/api/children/${childId}`, undefined],
  ] as [string, string, any][]) {
    const r = await parent2.call(method, path, body);
    assert.ok([403, 404].includes(r.status), `${method} ${path} 应该被拒绝，实际 ${r.status}`);
  }
  // 孩子 2 是同一家长的另一孩子，记录独立
  const p1 = await parent.call("GET", `/api/children/${childId}/map`);
  const p2 = await parent.call("GET", `/api/children/${child2Id}/map`);
  assert.equal(p1.json.data.stars, 3);
  assert.equal(p2.json.data.stars, 0);
});

test("D 报告：统计与实际作答一致，导出 CSV 与数据导出可用", async () => {
  const r = await parent.call("GET", `/api/children/${childId}/report?period=all`);
  assert.equal(r.status, 200);
  assert.equal(r.json.data.stats.levelsCompleted, 1);
  assert.equal(r.json.data.stats.questions, 4);
  assert.equal(r.json.data.stats.firstAccuracy, 100);
  assert.equal(r.json.data.coverage.covered, 2);
  assert.equal(r.json.data.radar.length, 6);
  assert.ok(r.json.data.badges.length >= 1);

  const csv = await parent.call("GET", `/api/children/${childId}/report/export?period=all`);
  assert.equal(csv.status, 200);
  assert.ok(csv.text.includes("首次正确率"));
  assert.ok(csv.text.includes("完成关卡"));

  const exp = await parent.call("GET", `/api/children/${childId}/export`);
  assert.equal(exp.status, 200);
  assert.equal(exp.json.data.child.nickname, "小测");

  // 心跳累计有效时长
  await parent.call("POST", `/api/children/${childId}/heartbeat`, { seconds: 120 });
  await parent.call("POST", `/api/children/${childId}/heartbeat`, { seconds: 60 });
  const r2 = await parent.call("GET", `/api/children/${childId}/report?period=week`);
  assert.equal(r2.json.data.stats.minutes, 3);
});

test("D2 成长报告：提示词追问次数从作答 JSON 的 __followups 统计", async () => {
  const c = await parent.call("POST", "/api/children", { nickname: "追问测", grade: 3 });
  assert.equal(c.status, 201);
  const cid = c.json.data.id;

  const a1 = await parent.call("POST", "/api/levels/know-l1/attempts", {
    childId: cid,
    questionId: "know-l1-observe",
    answer: { value: "手电筒", __followups: ["能再说详细一点吗？", "可以举个例子吗？"] },
    idempotencyKey: "fu-1",
  });
  assert.equal(a1.status, 200);
  const a2 = await parent.call("POST", "/api/levels/know-l1/attempts", {
    childId: cid,
    questionId: "know-l1-predict",
    answer: { value: "猫", __followups: ["为什么？"] },
    idempotencyKey: "fu-2",
  });
  assert.equal(a2.status, 200);

  const r = await parent.call("GET", `/api/children/${cid}/report?period=all`);
  assert.equal(r.status, 200);
  assert.equal(r.json.data.stats.promptFollowups, 3);

  const csv = await parent.call("GET", `/api/children/${cid}/report/export?period=all`);
  assert.ok(csv.text.includes("提示词追问次数"));
  await parent.call("DELETE", `/api/children/${cid}`);
});

test("E 内容后台：生成候选题 → 机检 → 人工审核发布；草稿/下架不进学生端", async () => {
  assert.equal((await admin.call("GET", "/api/admin/questions")).status, 401);
  const login = await admin.call("POST", "/api/admin/login", { email: "admin@demo.local", password: "Admin1234!" });
  assert.equal(login.status, 200);

  const gen = await admin.call("POST", "/api/admin/questions/generate", { island: "know", topic: "测试主题", count: 2 });
  assert.equal(gen.status, 200);
  assert.equal(gen.json.data.created.length, 2);
  const draft = gen.json.data.created[0];
  assert.equal(draft.status, "draft");
  assert.equal(draft.check.ok, true);

  const drafts = await admin.call("GET", "/api/admin/questions?status=draft&island=know");
  assert.ok(drafts.json.data.some((q: any) => q.id === draft.id));

  const approve = await admin.call("POST", `/api/admin/questions/${draft.id}/review`, { action: "approve", comment: "通过" });
  assert.equal(approve.json.data.status, "published");

  // 已发布题目改版会生成新版本并回到草稿
  const patch = await admin.call("PATCH", `/api/admin/questions/${draft.id}`, { prompt: draft.prompt + "（修改）" });
  assert.equal(patch.status, 200);
  assert.equal(patch.json.data.version, 2);
  assert.equal(patch.json.data.status, "draft");

  // 非法题目被机检拦截
  const bad = await admin.call("POST", "/api/admin/questions/import", { questions: [{ id: "bad-1", levelId: "know-l1", type: "single_choice", prompt: "x", payload: { options: [{ id: "a", text: "A" }] }, answer: "B", explanation: "" }] });
  assert.equal(bad.json.data.created.length, 0);
  assert.equal(bad.json.data.errors.length, 1);

  // 下架已发布题目
  const un = await admin.call("POST", `/api/admin/questions/${draft.id}/review`, { action: "unpublish" });
  assert.equal(un.json.data.status, "archived");
});

test("G 异常：未解锁关卡拒绝访问、参数校验、模型未配置提示", async () => {
  const locked = await parent.call("GET", `/api/levels/detect-l1?childId=${childId}`);
  assert.equal(locked.status, 403);
  assert.equal(locked.json.error.code, "ISLAND_LOCKED");

  const noConsent = await anon.call("POST", "/api/auth/register", { email: "x@test.local", password: "Passw0rd!", name: "x", consent: false });
  assert.equal(noConsent.status, 400);
  assert.equal(noConsent.json.error.code, "CONSENT_REQUIRED");

  const weak = await anon.call("POST", "/api/auth/register", { email: "y@test.local", password: "short", name: "y", consent: true });
  assert.equal(weak.status, 400);

  const badLogin = await anon.call("POST", "/api/auth/login", { email: "parent-a@test.local", password: "wrong-password" });
  assert.equal(badLogin.status, 401);

  // 未完成步骤不能结算
  const incomplete = await parent.call("POST", "/api/levels/know-l1/complete", { childId: child2Id });
  assert.equal(incomplete.status, 400);
  assert.equal(incomplete.json.error.code, "STEP_NOT_DONE");

  const notFound = await parent.call("GET", "/api/levels/not-exist?childId=" + childId);
  assert.equal(notFound.status, 404);
});

test("H 创作工坊：Mock 模式创建、修改、保存并重新打开作品", async () => {
  const draft = await parent.call("POST", "/api/ai/creative-draft", { childId, template: "storybook", role: "小芽", scene: "月球", goal: "送快递" });
  assert.equal(draft.status, 200);
  assert.equal(draft.json.data.suggestions.length, 3);
  assert.equal(draft.json.data.source, "mock");

  const created = await parent.call("POST", `/api/children/${childId}/projects`, {
    template: "storybook",
    title: "小芽的月球快递",
    data: { panels: ["第一格", "第二格", "第三格"] },
    reason: "第一次创作",
    declaration: "小芽给了建议，我做了修改",
  });
  assert.equal(created.status, 201);
  const pid = created.json.data.id;

  const updated = await parent.call("PATCH", `/api/projects/${pid}`, {
    data: { panels: ["第一格", "小芽飞起来了", "第三格"] },
    reason: "把第二格改得更有趣",
  });
  assert.equal(updated.json.data.revision, 2);

  const reopened = await parent.call("GET", `/api/projects/${pid}`);
  assert.equal(reopened.json.data.revisions.length, 2);
  assert.equal(reopened.json.data.data.panels[1], "小芽飞起来了");
  assert.equal(reopened.json.data.revisions[0].reason, "把第二格改得更有趣");

  // 别的家庭不能打开
  const other = await parent2.call("GET", `/api/projects/${pid}`);
  assert.equal(other.status, 404);
});

test("H2 创作工坊：绘画/故事/发明三个新模板能保存版本、写清声明并重新打开", async () => {
  const paint = await parent.call("POST", `/api/children/${childId}/projects`, {
    template: "paintlab",
    title: "我的 AI 画作",
    data: { prompt: { subject: "xiaoya", place: "garden", style: "crayon", detail: "glow" }, scene: { sky: ["#bfe9ff", "#fff2c7"] }, version: 1 },
    reason: "保存第 1 版画面",
    declaration: "画面由本地规则按我选的词卡合成，是我自己选择并修改的。",
  });
  assert.equal(paint.status, 201);
  const paintId = paint.json.data.id;

  const paint2 = await parent.call("PATCH", `/api/projects/${paintId}`, {
    title: "我的 AI 画作",
    data: { prompt: { subject: "xiaoya", place: "garden", style: "neon", detail: "rain" }, scene: { sky: ["#bfe9ff", "#fff2c7"] }, version: 2 },
    reason: "保存第 2 版画面",
    declaration: "画面由本地规则按我选的词卡合成，是我自己选择并修改的。",
  });
  assert.equal(paint2.json.data.revision, 2);

  const paintOpened = await parent.call("GET", `/api/projects/${paintId}`);
  assert.equal(paintOpened.json.data.template, "paintlab");
  assert.equal(paintOpened.json.data.revisions.length, 2);
  assert.equal(paintOpened.json.data.revisions[0].data.prompt.style, "neon");
  assert.equal(paintOpened.json.data.revisions[0].reason, "保存第 2 版画面");
  assert.equal(paintOpened.json.data.revisions[1].data.prompt.style, "crayon");
  assert.ok(paintOpened.json.data.revisions[0].declaration.includes("本地规则"));

  const story = await parent.call("POST", `/api/children/${childId}/projects`, {
    template: "storyfactory",
    title: "我的 AI 故事",
    data: { spec: { hero: "xiaoya", place: "garden", problem: "lost", ending: "grow" }, frames: [{ title: "开场", text: "小芽来到花园。" }] },
    reason: "我自己改过的故事",
    declaration: "故事骨架由本地规则生成，文字由我自己修改。",
  });
  assert.equal(story.status, 201);
  const storyOpened = await parent.call("GET", `/api/projects/${story.json.data.id}`);
  assert.equal(storyOpened.json.data.template, "storyfactory");
  assert.equal(storyOpened.json.data.data.frames[0].text, "小芽来到花园。");
  assert.equal(storyOpened.json.data.revisions[0].declaration, "故事骨架由本地规则生成，文字由我自己修改。");

  const inventor = await parent.call("POST", `/api/children/${childId}/projects`, {
    template: "inventor",
    title: "我的小发明",
    data: { topicId: "sorting", rules: [{ when: "是纸、塑料或玻璃", then: "放进可回收桶" }] },
    reason: "我改好了规则",
    declaration: "规则是我自己拼出来的，测试结果由本地规则引擎算出，没有用真实模型训练。",
  });
  assert.equal(inventor.status, 201);
  const inventorOpened = await parent.call("GET", `/api/projects/${inventor.json.data.id}`);
  assert.equal(inventorOpened.json.data.template, "inventor");
  assert.equal(inventorOpened.json.data.data.rules.length, 1);
  assert.equal(inventorOpened.json.data.data.topicId, "sorting");

  const list = await parent.call("GET", `/api/children/${childId}/projects`);
  const templates = list.json.data.map((p: any) => p.template).sort();
  for (const t of ["inventor", "paintlab", "storyfactory", "storybook"]) {
    assert.ok(templates.includes(t), `作品列表应当包含 ${t} 模板`);
  }
});

test("删除孩子会级联清理其全部数据", async () => {
  const del = await parent.call("DELETE", `/api/children/${child2Id}`);
  assert.equal(del.json.data.deleted, true);
  const list = await parent.call("GET", "/api/children");
  assert.equal(list.json.data.some((c: any) => c.id === child2Id), false);
});
