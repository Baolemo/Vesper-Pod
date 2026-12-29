import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const PORT = 9700 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "vesper-games-"));
const dbFile = join(dir, "test.db");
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
const parent2 = new Client();
const anon = new Client();
let childId = 0;

before(async () => {
  proc = spawn(process.execPath, [resolve(import.meta.dirname, "..", "server", "src", "index.ts")], {
    env: { ...process.env, PORT: String(PORT), VESPER_DB_PATH: dbFile },
    stdio: "ignore",
  });
  await waitHealth();
});
after(() => proc?.kill());

test("未登录不能上报或查询游戏记录", async () => {
  const r1 = await anon.call("POST", "/api/games/runs", { childId: 1, gameId: "route", level: 1, completed: true });
  assert.equal(r1.status, 401);
  const r2 = await anon.call("GET", `/api/games/runs?childId=1`);
  assert.equal(r2.status, 401);
  const r3 = await anon.call("GET", `/api/games/summary?childId=1`);
  assert.equal(r3.status, 401);
});

test("游戏记录：上报、gameId 校验、查询与 summary、进入家长报告与 CSV", async () => {
  await parent.call("POST", "/api/auth/register", { email: "games-parent@test.local", password: "Passw0rd!", name: "家长", consent: true });
  const c = await parent.call("POST", "/api/children", { nickname: "游戏小测", grade: 3 });
  childId = c.json.data.id;

  const badGame = await parent.call("POST", "/api/games/runs", { childId, gameId: "not-a-game", level: 1, completed: true, attempts: 1, stars: 3, score: 100 });
  assert.equal(badGame.status, 400);
  assert.equal(badGame.json.error.code, "BAD_GAME");

  const r1 = await parent.call("POST", "/api/games/runs", { childId, gameId: "route", level: 1, completed: true, attempts: 2, stars: 3, score: 300 });
  assert.equal(r1.status, 201);
  assert.equal(r1.json.data.gameId, "route");
  assert.equal(r1.json.data.level, 1);
  assert.equal(r1.json.data.completed, true);
  assert.equal(r1.json.data.stars, 3);

  const r2 = await parent.call("POST", "/api/games/runs", { childId, gameId: "route", level: 2, completed: true, attempts: 1, stars: 2, score: 200 });
  assert.equal(r2.status, 201);
  const r3 = await parent.call("POST", "/api/games/runs", { childId, gameId: "fairness", level: 1, completed: true, attempts: 1, stars: 3, score: 100, insight: "我发现了：AI 认得好不好取决于样本多不多、匀不匀。" });
  assert.equal(r3.status, 201);

  const clamped = await parent.call("POST", "/api/games/runs", { childId, gameId: "story", level: 99, completed: false, attempts: -5, stars: 99, score: 99999 });
  assert.equal(clamped.status, 201);
  assert.equal(clamped.json.data.level, 3);
  assert.equal(clamped.json.data.stars, 3);
  assert.equal(clamped.json.data.attempts, 0);
  assert.equal(clamped.json.data.score, 1000);

  const list = await parent.call("GET", `/api/games/runs?childId=${childId}`);
  assert.equal(list.status, 200);
  assert.equal(list.json.data.runs.length, 4);
  assert.equal(list.json.data.runs[0].gameId, "story");
  assert.equal(list.json.data.summary.length, 6);

  const route = list.json.data.summary.find((s: any) => s.gameId === "route");
  assert.equal(route.runs, 2);
  assert.equal(route.completed, 2);
  assert.equal(route.bestStars, 3);
  assert.ok(route.lastAt);

  const summary = await parent.call("GET", `/api/games/summary?childId=${childId}`);
  assert.equal(summary.status, 200);
  assert.equal(summary.json.data.length, 6);
  assert.equal(summary.json.data.find((s: any) => s.gameId === "fairness").bestStars, 3);
  assert.ok(summary.json.data.every((s: any) => s.unlocked === true));

  const report = await parent.call("GET", `/api/children/${childId}/report?period=all`);
  assert.equal(report.status, 200);
  assert.equal(report.json.data.gameExploration.completed, 3);
  assert.equal(report.json.data.gameExploration.games.length, 6);
  assert.equal(report.json.data.gameExploration.latestInsight, "我发现了：AI 认得好不好取决于样本多不多、匀不匀。");

  const csv = await parent.call("GET", `/api/children/${childId}/report/export?period=all`);
  assert.ok(csv.text.includes("游戏岛探索完成次数"));
  assert.ok(csv.text.includes("最近发现卡"));
});

test("跨家长越权：不能给别人的孩子写记录，也不能读到别人的游戏记录", async () => {
  await parent2.call("POST", "/api/auth/register", { email: "games-parent2@test.local", password: "Passw0rd!", name: "家长2", consent: true });
  const w = await parent2.call("POST", "/api/games/runs", { childId, gameId: "route", level: 1, completed: true, attempts: 1, stars: 3, score: 100 });
  assert.equal(w.status, 404);
  const g1 = await parent2.call("GET", `/api/games/runs?childId=${childId}`);
  assert.equal(g1.status, 404);
  const g2 = await parent2.call("GET", `/api/games/summary?childId=${childId}`);
  assert.equal(g2.status, 404);
});

test("删除孩子时级联删除 game_runs", async () => {
  const del = await parent.call("DELETE", `/api/children/${childId}`);
  assert.equal(del.status, 200);
  const db = new DatabaseSync(dbFile);
  const row = db.prepare(`SELECT COUNT(*) AS n FROM game_runs WHERE child_id = ?`).get(childId) as { n: number };
  db.close();
  assert.equal(row.n, 0);
});
