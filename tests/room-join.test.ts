import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PORT = 9600 + Math.floor(Math.random() * 300);
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "vesper-room-join-"));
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
const anon = new Client();
let roomId = 0;
let roomCode = "";
let redGroupId = 0;
let blueGroupId = 0;
let studentToken = "";

before(async () => {
  proc = spawn(process.execPath, [resolve(import.meta.dirname, "..", "server", "src", "index.ts")], {
    env: { ...process.env, PORT: String(PORT), VESPER_DB_PATH: join(dir, "test.db") },
    stdio: "ignore",
  });
  await waitHealth();
});
after(() => proc?.kill());

test("学生自助加入：房间码校验、昵称、分组，重名返回同一凭证", async () => {
  await teacher.call("POST", "/api/teacher/register", { email: "teacher-join@test.local", password: "Passw0rd!", name: "王老师" });
  const created = await teacher.call("POST", "/api/teacher/rooms", { name: "三年级 AI 合作课", groupCount: 2 });
  assert.equal(created.status, 201);
  roomId = created.json.data.id;
  roomCode = created.json.data.code;
  redGroupId = created.json.data.groups[0].id;
  blueGroupId = created.json.data.groups[1].id;
  assert.equal(created.json.data.allowSelfJoin, true);

  const notFound = await anon.call("POST", "/api/room/ZZZZ/join", { nickname: "小满", groupId: redGroupId });
  assert.equal(notFound.status, 404);
  assert.equal(notFound.json.error.code, "ROOM_NOT_FOUND");

  const emptyName = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "  ", groupId: redGroupId });
  assert.equal(emptyName.status, 400);

  const badGroup = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "小满", groupId: 999999 });
  assert.equal(badGroup.status, 400);
  assert.equal(badGroup.json.error.code, "BAD_GROUP");

  const joined = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "小满", groupId: redGroupId });
  assert.equal(joined.status, 201);
  assert.equal(joined.json.data.existing, false);
  assert.equal(joined.json.data.member.nickname, "小满");
  assert.equal(joined.json.data.member.groupName, "红队");
  assert.match(joined.json.data.studentToken, /^[0-9a-f]{48}$/);
  studentToken = joined.json.data.studentToken;

  const dup = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "小满", groupId: blueGroupId });
  assert.equal(dup.status, 200);
  assert.equal(dup.json.data.existing, true);
  assert.equal(dup.json.data.studentToken, studentToken);
  assert.equal(dup.json.data.member.groupId, redGroupId);

  const me = await anon.call("GET", `/api/room/${roomCode}/me?token=${studentToken}`);
  assert.equal(me.status, 200);
  assert.equal(me.json.data.me.nickname, "小满");
  assert.equal(me.json.data.me.completed, false);
  assert.equal(me.json.data.group.name, "红队");
  assert.equal(me.json.data.group.members.length, 1);
  assert.equal(me.json.data.room.status, "waiting");

  const badToken = await anon.call("GET", `/api/room/${roomCode}/me?token=not-a-real-token`);
  assert.equal(badToken.status, 401);

  const detail = await teacher.call("GET", `/api/teacher/rooms/${roomId}`);
  assert.equal(detail.json.data.totals.members, 1);
  assert.equal(detail.json.data.groups[0].members[0].selfJoined, true);
});

test("学生标记「我完成了」，教师端实时统计可见", async () => {
  const before = await teacher.call("GET", `/api/teacher/rooms/${roomId}`);
  assert.equal(before.json.data.totals.completed, 0);

  const done = await anon.call("POST", `/api/room/${roomCode}/me/complete`, { token: studentToken });
  assert.equal(done.status, 200);
  assert.equal(done.json.data.me.completed, true);
  assert.equal(done.json.data.group.completed, 1);
  assert.equal(done.json.data.group.total, 1);

  const detail = await teacher.call("GET", `/api/teacher/rooms/${roomId}`);
  assert.equal(detail.json.data.totals.completed, 1);
  assert.equal(detail.json.data.groups[0].members[0].completed, true);

  const bad = await anon.call("POST", `/api/room/${roomCode}/me/complete`, { token: "invalid" });
  assert.equal(bad.status, 401);
});

test("关闭自助加入开关后，新学生加入返回 403；重新开启后恢复", async () => {
  const off = await teacher.call("PATCH", `/api/teacher/rooms/${roomId}`, { allowSelfJoin: false });
  assert.equal(off.status, 200);
  assert.equal(off.json.data.allowSelfJoin, false);

  const blocked = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "小禾", groupId: redGroupId });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json.error.code, "SELF_JOIN_DISABLED");

  const on = await teacher.call("PATCH", `/api/teacher/rooms/${roomId}`, { allowSelfJoin: true });
  assert.equal(on.json.data.allowSelfJoin, true);

  const ok = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "小禾", groupId: blueGroupId });
  assert.equal(ok.status, 201);
  assert.equal(ok.json.data.member.groupName, "蓝队");
});

test("已结束的房间不能自助加入，也不能提交完成", async () => {
  const ended = await teacher.call("POST", `/api/teacher/rooms/${roomId}/end`);
  assert.equal(ended.json.data.status, "ended");

  const join = await anon.call("POST", `/api/room/${roomCode}/join`, { nickname: "阿星", groupId: redGroupId });
  assert.equal(join.status, 400);
  assert.equal(join.json.error.code, "ROOM_ENDED");

  const done = await anon.call("POST", `/api/room/${roomCode}/me/complete`, { token: studentToken });
  assert.equal(done.status, 400);
  assert.equal(done.json.error.code, "ROOM_ENDED");

  const me = await anon.call("GET", `/api/room/${roomCode}/me?token=${studentToken}`);
  assert.equal(me.status, 200);
  assert.equal(me.json.data.room.status, "ended");
  assert.equal(me.json.data.me.completed, true);
});
