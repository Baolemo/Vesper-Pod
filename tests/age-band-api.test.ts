import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PORT = 9900 + Math.floor(Math.random() * 80);
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "vesper-band-"));
let proc: ChildProcess;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      /* retry */
    }
    await sleep(150);
  }
  throw new Error("server did not start");
}

class Client {
  cookie = "";
  async call(method: string, path: string, body?: any) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const sc = res.headers.get("set-cookie");
    if (sc) this.cookie = sc.split(";")[0];
    const text = await res.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    return { status: res.status, json, text };
  }
}

const parent = new Client();
let youngId = 0;
let gradedId = 0;

before(async () => {
  proc = spawn(process.execPath, [resolve(import.meta.dirname, "..", "server", "src", "index.ts")], {
    env: { ...process.env, PORT: String(PORT), VESPER_DB_PATH: join(dir, "test.db") },
    stdio: "ignore",
  });
  await waitHealth();
});
after(() => proc?.kill());

test("创建孩子：可以带 ageBand；不传时按年级推导", async () => {
  const reg = await parent.call("POST", "/api/auth/register", { email: "band@test.local", password: "Passw0rd!", name: "家长", consent: true });
  assert.equal(reg.status, 201);

  const young = await parent.call("POST", "/api/children", { nickname: "小芽", grade: 1, ageBand: "3-5" });
  assert.equal(young.status, 201);
  assert.equal(young.json.data.ageBand, "3-5");
  youngId = young.json.data.id;

  const g1 = await parent.call("POST", "/api/children", { nickname: "一年", grade: 1 });
  assert.equal(g1.status, 201);
  assert.equal(g1.json.data.ageBand, "6-8");

  const g4 = await parent.call("POST", "/api/children", { nickname: "四年", grade: 4 });
  assert.equal(g4.status, 201);
  assert.equal(g4.json.data.ageBand, "9-12");
  gradedId = g4.json.data.id;

  const me = await parent.call("GET", "/api/auth/me");
  assert.equal(me.status, 200);
  const list = me.json.data.children as any[];
  assert.equal(list.find((c) => c.id === youngId).ageBand, "3-5");
  assert.equal(list.find((c) => c.id === g4.json.data.id).ageBand, "9-12");

  const all = await parent.call("GET", "/api/children");
  assert.ok(all.json.data.every((c: any) => ["3-5", "6-8", "9-12"].includes(c.ageBand)));
});

test("非法 ageBand 返回 400 BAD_AGE_BAND（创建与修改）", async () => {
  const badCreate = await parent.call("POST", "/api/children", { nickname: "坏值", grade: 3, ageBand: "4-6" });
  assert.equal(badCreate.status, 400);
  assert.equal(badCreate.json.error.code, "BAD_AGE_BAND");

  const badPatch = await parent.call("PATCH", `/api/children/${youngId}`, { ageBand: "18+" });
  assert.equal(badPatch.status, 400);
  assert.equal(badPatch.json.error.code, "BAD_AGE_BAND");
});

test("PATCH 修改 ageBand；只改年级时按新年级推导", async () => {
  const p1 = await parent.call("PATCH", `/api/children/${youngId}`, { ageBand: "9-12" });
  assert.equal(p1.status, 200);
  assert.equal(p1.json.data.ageBand, "9-12");
  const me1 = await parent.call("GET", "/api/auth/me");
  assert.equal(me1.json.data.children.find((c: any) => c.id === youngId).ageBand, "9-12");

  // 只改昵称，不改 ageBand
  const p2 = await parent.call("PATCH", `/api/children/${youngId}`, { nickname: "小芽儿" });
  assert.equal(p2.json.data.ageBand, "9-12");

  // 只改年级 → 按 grade 推导
  const p3 = await parent.call("PATCH", `/api/children/${youngId}`, { grade: 2 });
  assert.equal(p3.json.data.ageBand, "6-8");
});

test("map、report、CSV 都带当前阶段与适龄建议", async () => {
  const map = await parent.call("GET", `/api/children/${gradedId}/map`);
  assert.equal(map.status, 200);
  assert.equal(map.json.data.child.ageBand, "9-12");
  assert.equal(typeof map.json.data.todayMinutes, "number");

  const report = await parent.call("GET", `/api/children/${gradedId}/report?period=all`);
  assert.equal(report.status, 200);
  assert.equal(report.json.data.child.ageBand, "9-12");
  assert.equal(report.json.data.ageGuide.band, "9-12");
  assert.equal(report.json.data.ageGuide.name, "创造进阶期");
  assert.ok(report.json.data.ageGuide.session.includes("15–25"));

  const csv = await parent.call("GET", `/api/children/${gradedId}/report/export?period=all`);
  assert.ok(csv.text.includes("孩子当前阶段"));
  assert.ok(csv.text.includes("适龄建议"));
  assert.ok(csv.text.includes("创造进阶期"));
});

test("9–12 的理由题 insight 写入 game_runs 并在报告统计为说理由次数", async () => {
  const run = await parent.call("POST", "/api/games/runs", {
    childId: gradedId,
    gameId: "training",
    level: 1,
    completed: false,
    attempts: 1,
    stars: 0,
    score: 0,
    insight: "理由题：选 B（答对）· 小芽能认出没见过的绿色外星人，最主要是因为什么？",
  });
  assert.equal(run.status, 201);
  assert.ok(run.json.data.insight.startsWith("理由题："));

  const report = await parent.call("GET", `/api/children/${gradedId}/report?period=all`);
  assert.equal(report.json.data.gameExploration.whyCount, 1);
});
