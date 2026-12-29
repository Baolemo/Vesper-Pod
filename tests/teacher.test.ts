import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PORT = 9300 + Math.floor(Math.random() * 300);
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "vesper-teacher-"));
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

const teacher = new Client();
const teacher2 = new Client();
const anon = new Client();
let roomId = 0;
let redGroupId = 0;
let memberId = 0;

before(async () => {
  proc = spawn(process.execPath, [resolve(import.meta.dirname, "..", "server", "src", "index.ts")], {
    env: { ...process.env, PORT: String(PORT), VESPER_DB_PATH: join(dir, "test.db") },
    stdio: "ignore",
  });
  await waitHealth();
});
after(() => proc?.kill());

test("未登录教师不能访问课堂接口", async () => {
  const r = await anon.call("GET", "/api/teacher/rooms");
  assert.equal(r.status, 401);
  assert.equal(r.json.error.code, "TEACHER_UNAUTHENTICATED");
});

test("教师端：注册 → 创建房间（房间码）→ 分组 → 加学生 → 开始/结束 → 完成情况", async () => {
  const reg = await teacher.call("POST", "/api/teacher/register", { email: "teacher@test.local", password: "Passw0rd!", name: "王老师" });
  assert.equal(reg.status, 201);
  assert.equal(reg.json.data.teacher.name, "王老师");

  const created = await teacher.call("POST", "/api/teacher/rooms", { name: "三年级 AI 合作课", groupCount: 4 });
  assert.equal(created.status, 201);
  const room = created.json.data;
  roomId = room.id;
  assert.match(room.code, /^[A-Z]{4}$/);
  assert.equal(room.status, "waiting");
  assert.equal(room.groups.length, 4);
  assert.deepEqual(room.groups.map((g: any) => g.name), ["红队", "蓝队", "绿队", "黄队"]);
  redGroupId = room.groups[0].id;

  const add1 = await teacher.call("POST", `/api/teacher/rooms/${roomId}/members`, { nickname: "小满", groupId: redGroupId });
  assert.equal(add1.status, 201);
  memberId = add1.json.data.id;
  const add2 = await teacher.call("POST", `/api/teacher/rooms/${roomId}/members`, { nickname: "小禾", groupId: redGroupId });
  assert.equal(add2.status, 201);

  // 加一个自定义小组
  const g = await teacher.call("POST", `/api/teacher/rooms/${roomId}/groups`, { name: "星星队" });
  assert.equal(g.status, 201);
  assert.equal(g.json.data.groups.length, 5);

  // 开始课堂
  const started = await teacher.call("POST", `/api/teacher/rooms/${roomId}/start`);
  assert.equal(started.json.data.status, "active");
  assert.ok(started.json.data.startedAt);

  // 标记完成
  const done = await teacher.call("PATCH", `/api/teacher/rooms/${roomId}/members/${memberId}`, { completed: true });
  assert.equal(done.status, 200);
  assert.equal(done.json.data.totals.members, 2);
  assert.equal(done.json.data.totals.completed, 1);
  assert.equal(done.json.data.groups[0].members.find((m: any) => m.id === memberId).completed, true);

  // 房间码公开只读查询（用于大屏）
  const pub = await anon.call("GET", `/api/room/${room.code}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.json.data.name, "三年级 AI 合作课");
  assert.equal(pub.json.data.status, "active");
  assert.equal(pub.json.data.totals.completed, 1);

  // 结束课堂
  const ended = await teacher.call("POST", `/api/teacher/rooms/${roomId}/end`);
  assert.equal(ended.json.data.status, "ended");
  assert.ok(ended.json.data.endedAt);

  // 列表与详情
  const list = await teacher.call("GET", "/api/teacher/rooms");
  assert.equal(list.json.data.length, 1);
  const detail = await teacher.call("GET", `/api/teacher/rooms/${roomId}`);
  assert.equal(detail.json.data.groups[0].members.length, 2);
});

test("课堂数据隔离：另一个教师看不到、改不了别人的房间", async () => {
  await teacher2.call("POST", "/api/teacher/register", { email: "teacher2@test.local", password: "Passw0rd!", name: "李老师" });
  const list = await teacher2.call("GET", "/api/teacher/rooms");
  assert.equal(list.json.data.length, 0);
  const detail = await teacher2.call("GET", `/api/teacher/rooms/${roomId}`);
  assert.equal(detail.status, 404);
  const start = await teacher2.call("POST", `/api/teacher/rooms/${roomId}/start`);
  assert.equal(start.status, 404);
  const del = await teacher2.call("DELETE", `/api/teacher/rooms/${roomId}/members/${memberId}`);
  assert.equal(del.status, 404);
});

test("房间码不存在时返回 404，未知小组被拒绝", async () => {
  const r = await anon.call("GET", "/api/room/ZZZZ");
  assert.equal(r.status, 404);
  const bad = await teacher.call("POST", `/api/teacher/rooms/${roomId}/members`, { nickname: "测试", groupId: 999999 });
  assert.equal(bad.status, 400);
  const noName = await teacher.call("POST", `/api/teacher/rooms/${roomId}/members`, { nickname: "", groupId: redGroupId });
  assert.equal(noName.status, 400);
});

test("家长端接口不会暴露教师端数据，学生端导航没有教师入口", async () => {
  // 家长会话不能调用教师接口
  const parent = new Client();
  await parent.call("POST", "/api/auth/register", { email: "parent-t@test.local", password: "Passw0rd!", name: "家长", consent: true });
  const r = await parent.call("GET", "/api/teacher/rooms");
  assert.equal(r.status, 401);
  // 家长会话 cookie 不能当作教师会话
  const r2 = await parent.call("GET", "/api/teacher/me");
  assert.equal(r2.status, 401);
  // 首页 HTML 不包含教师端链接（家庭版学生端不展示教师入口）
  const html = await (await fetch(`${BASE}/`)).text();
  assert.equal(html.includes("/teacher"), false);
});
