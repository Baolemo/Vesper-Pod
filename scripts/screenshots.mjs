// 使用本机 Chrome + CDP 截取真实运行截图（需要服务已启动在 http://127.0.0.1:8788）
// 运行：node scripts/screenshots.mjs
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8788";
const OUT = resolve(import.meta.dirname, "..", "docs", "screenshots");
mkdirSync(OUT, { recursive: true });
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const chrome = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!chrome) {
  console.error("找不到 Chrome/Edge，跳过截图");
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9400 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(join(tmpdir(), "vesper-shot-"));
const proc = spawn(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--window-size=1440,900", "about:blank"], { stdio: "ignore" });

let wsUrl;
for (let i = 0; i < 50; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === "page");
    if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(200);
}
if (!wsUrl) { console.error("CDP 未就绪"); proc.kill(); process.exit(1); }

const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) console.error("eval error:", r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
  return r.result?.result?.value;
};
await send("Page.enable");
await send("Runtime.enable");

async function viewport(width, height, mobile = false) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
}
async function goto(path, wait = 1500) {
  await send("Page.navigate", { url: BASE + path });
  await sleep(wait);
}
async function shot(name, full = false) {
  let params = { format: "png", captureBeyondViewport: false };
  if (full) {
    const dim = await evaluate("JSON.stringify({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight})");
    const { w, h } = JSON.parse(dim);
    params = { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } };
  }
  const r = await send("Page.captureScreenshot", params);
  writeFileSync(join(OUT, name), Buffer.from(r.result.data, "base64"));
  console.log("saved", name);
}

await viewport(1440, 900);
await goto("/login");
await shot("01-login.png");

// 登录演示家长
const loginOk = await evaluate(`fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"parent@demo.local",password:"Demo1234!"})}).then(r=>r.ok)`);
console.log("login:", loginOk);

await goto("/", 1800);
await shot("02-home.png");
await goto("/map", 1500);
await shot("03-map.png");
await goto("/level/train-l3", 1600);
await shot("04-level-train.png");
await goto("/level/data-l5", 1600);
await shot("05-level-hotspot.png");
await goto("/level/talk-l2", 1600);
await shot("05b-level-prompt.png");
await goto("/wrong", 1500);
await shot("06-wrong.png");
await goto("/report", 1800);
await shot("07-report.png");
await goto("/workshop", 1600);
await evaluate(`document.querySelectorAll(".tab-chip")[0]?.click()`);
await sleep(300);
await shot("08-workshop.png");

// 对话岛提示词积木 + 多轮追问
await goto("/level/talk-l2", 1600);
await evaluate(`document.querySelectorAll(".stepper .step")[2]?.click()`);
await sleep(400);
for (let i = 0; i < 3; i++) {
  await evaluate('document.querySelectorAll(".prompt-builder .pb-row")[' + i + ']?.querySelectorAll(".word-chip")[0]?.click()');
  await sleep(250);
}
await evaluate("document.querySelectorAll('.followup-box .word-chip')[0]?.click()");
await sleep(400);
await shot("08b-level-followup.png");

// 管理员
await goto("/admin", 1200);
await evaluate(`fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"admin@demo.local",password:"Admin1234!"})}).then(r=>r.ok)`);
await goto("/admin", 1600);
await shot("09-admin.png");

// 教师端课堂合作挑战
await goto("/teacher", 1200);
await evaluate(`fetch("/api/teacher/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"teacher@demo.local",password:"Teacher1234!"})}).then(r=>r.ok)`);
const roomReady = await evaluate(`(async () => {
  const rooms = await (await fetch("/api/teacher/rooms")).json();
  if (rooms.data?.length) return true;
  const r = await (await fetch("/api/teacher/rooms",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"三年级 AI 素养合作课",groupCount:4})})).json();
  const id = r.data.id;
  const g = r.data.groups[0].id;
  for (const nick of ["小满","小禾","阿星","果果"]) {
    await fetch("/api/teacher/rooms/" + id + "/members",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:nick,groupId:g})});
  }
  await fetch("/api/teacher/rooms/" + id + "/start",{method:"POST"});
  return true;
})()`);
console.log("teacher room ready:", roomReady);
await goto("/teacher", 1600);
await evaluate(`document.querySelector(".room-item")?.click()`);
await sleep(400);
await shot("11-teacher.png");

// 学生自助加入课堂（公开页面，不需要家长登录）
const joinCode = await evaluate(`(async () => {
  const rooms = await (await fetch("/api/teacher/rooms")).json();
  const active = rooms.data?.find((r) => r.status !== "ended");
  if (active) return active.code;
  const r = await (await fetch("/api/teacher/rooms",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"三年级 AI 素养合作课",groupCount:4})})).json();
  const room = r.data;
  await fetch("/api/teacher/rooms/" + room.id + "/members",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:"小满",groupId:room.groups[0].id})});
  await fetch("/api/teacher/rooms/" + room.id + "/start",{method:"POST"});
  return room.code;
})()`);
const joinReady = await evaluate(`(async () => {
  const code = ${JSON.stringify(joinCode)};
  const j = await (await fetch("/api/room/" + code + "/join", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:"小星"})})).json();
  if (!j.ok) return false;
  localStorage.setItem("vesper.join." + code, j.data.studentToken);
  return true;
})()`);
console.log("join ready:", joinReady, joinCode);
await goto("/join?code=" + joinCode, 1400);
await shot("12-join.png");

// 小芽游戏岛 + 6 个进阶挑战关
await viewport(1440, 900);
await goto("/play", 1400);
await shot("15b-play.png", true);
await goto("/play/challenge/training", 1200);
await shot("16-challenge-training.png");
await goto("/play/challenge/bridge", 1200);
await shot("17-challenge-bridge.png");
await goto("/play/challenge/evidence", 1200);
await evaluate(`document.querySelector(".ch-ev-card")?.click()`);
await sleep(250);
await shot("18-challenge-evidence.png");
await goto("/play/challenge/route", 1200);
await evaluate(`(() => { const el = document.querySelector(".ch-board-route"); el?.focus(); el?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); el?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); el?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); })()`);
await sleep(300);
await shot("19-challenge-route.png");
await goto("/play/challenge/fairness", 1200);
await shot("20-challenge-fairness.png");
await goto("/play/challenge/story", 1200);
await shot("21-challenge-story.png");

// 分龄系统：3–5 阶段（示范提示、无 3 步步骤）与 9–12 阶段（说说你的理由）
await goto("/play", 1300);
await evaluate(`[...document.querySelectorAll(".band-pill")].find((b) => b.textContent.includes("3-5"))?.click()`);
await sleep(450);
await goto("/play/challenge/route", 1300);
await shot("22-band-3-5.png");
await goto("/play", 1300);
await evaluate(`[...document.querySelectorAll(".band-pill")].find((b) => b.textContent.includes("9-12"))?.click()`);
await sleep(450);
await goto("/play/challenge/fairness", 1300);
await evaluate(`[...document.querySelectorAll(".ch-dock-btn")].find((b) => b.textContent.includes("均衡补充"))?.click()`);
await sleep(250);
await evaluate(`document.querySelector(".ch-action")?.click()`);
await sleep(300);
await evaluate(`[...document.querySelectorAll(".ch-opt-line")].find((b) => b.textContent.includes("3 倍"))?.click()`);
await sleep(450);
await evaluate(`document.querySelector(".ch-why")?.scrollIntoView({ block: "center" })`);
await sleep(300);
await shot("23-band-9-12.png");

// 创客工坊：三个 AI 创造模块（本地确定性模拟，不是真实模型）
await viewport(1440, 900);
await goto("/workshop", 1500);
await evaluate(`[...document.querySelectorAll(".tab-chip")].find((b) => b.textContent.includes("AI 绘画实验室"))?.click()`);
await sleep(400);
await evaluate(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "霓虹")?.click()`);
await sleep(300);
await shot("24-paint-lab.png", true);
await goto("/workshop", 1500);
await evaluate(`[...document.querySelectorAll(".tab-chip")].find((b) => b.textContent.includes("AI 故事工厂"))?.click()`);
await sleep(400);
await evaluate(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("生成故事板"))?.click()`);
await sleep(500);
await evaluate(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("检查前后逻辑"))?.click()`);
await sleep(500);
await shot("25-story-factory.png", true);
await goto("/workshop", 1500);
await evaluate(`[...document.querySelectorAll(".tab-chip")].find((b) => b.textContent.includes("AI 发明家工作室"))?.click()`);
await sleep(400);
await evaluate(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("测试我的发明"))?.click()`);
await sleep(500);
await shot("26-inventor.png", true);

// 手机端
await viewport(390, 844, true);
await goto("/", 1600);
await shot("10-mobile-home.png");
await viewport(1440, 900);
ws.close();
proc.kill();
console.log("截图完成，输出目录：", OUT);
