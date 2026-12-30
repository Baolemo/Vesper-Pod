// 浏览器端冒烟测试：真实点击完成一个关卡（需要服务已启动 + 本机 Chrome）
// 运行：node scripts/ui-smoke.mjs
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8788";
const chrome = [process.env.CHROME_PATH, "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "/usr/bin/google-chrome"].filter(Boolean).find((p) => existsSync(p));
if (!chrome) { console.error("找不到 Chrome/Edge"); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9500 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(join(tmpdir(), "vesper-ui-"));
const proc = spawn(chrome, ["--headless=new", "--disable-gpu", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--window-size=1440,900", "about:blank"], { stdio: "ignore" });
let wsUrl;
for (let i = 0; i < 50; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === "page");
    if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(200);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === "Runtime.exceptionThrown") consoleErrors.push(msg.params?.exceptionDetails?.exception?.description ?? "exception");
  if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
  return r.result?.result?.value;
};
await send("Page.enable");
await send("Runtime.enable");

const content = JSON.parse(readFileSync(resolve(import.meta.dirname, "..", "content", "know.json"), "utf8"));
const qById = new Map(content.questions.map((q) => [q.id, q]));

const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok: Boolean(ok) }); console.log(`${ok ? "✓" : "✗"} ${name}${extra ? " · " + extra : ""}`); };

// 1. 登录
await send("Page.navigate", { url: BASE + "/login" });
await sleep(1200);
const logged = await ev(`fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"parent@demo.local",password:"Demo1234!"})}).then(r=>r.ok)`);
check("登录演示家长", logged);

// 2. 创建测试孩子并通过 UI 切换
const nick = "E2E" + Math.floor(Math.random() * 900 + 100);
const childId = await ev(`fetch("/api/children",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:${JSON.stringify(nick)},grade:3})}).then(r=>r.json()).then(j=>j.data.id)`);
check("创建孩子档案", typeof childId === "number", nick);
await ev(`localStorage.setItem("vesper.currentChild", ${JSON.stringify(String(childId))})`);

// 3. 打开关卡并逐步作答（真实点击按钮）
const level = content.levels.find((l) => l.id === "know-l1");
for (const step of level.steps) {
  const q = qById.get(step.questionId);
  await send("Page.navigate", { url: `${BASE}/level/know-l1` });
  await sleep(1400);
  // 切换到该步骤
  const stepIdx = level.steps.findIndex((s) => s.key === step.key);
  await ev(`document.querySelectorAll(".stepper .step")[${stepIdx}]?.click()`);
  await sleep(300);
  const answered = await ev(`(async () => {
    const q = ${JSON.stringify(q)};
    const answer = q.answer;
    const clickText = (t) => {
      const btn = [...document.querySelectorAll(".opt")].find((b) => b.textContent.trim() === t);
      if (btn) { btn.click(); return true; }
      return false;
    };
    if (q.type === "single_choice") return clickText(answer);
    if (q.type === "drag_classify") {
      for (const [item, cat] of Object.entries(answer)) {
        const row = [...document.querySelectorAll(".classify-item")].find((r) => r.querySelector(".ci-text")?.textContent.trim() === item);
        const btn = row && [...row.querySelectorAll(".chip-btn")].find((b) => b.textContent.trim() === cat);
        btn?.click();
      }
      return true;
    }
    if (q.type === "fill_blank") {
      const selects = [...document.querySelectorAll(".fill-blank select")];
      for (let i = 0; i < answer.length; i++) {
        const sel = selects[i];
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
        setter.call(sel, answer[i]);
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return true;
    }
    return false;
  })()`);
  await sleep(300);
  await ev(`[...document.querySelectorAll(".submit-row .btn")][0]?.click()`);
  await sleep(700);
  const fb = await ev(`document.querySelector(".feedback-box")?.className || ""`);
  check(`步骤「${step.label}」提交并返回反馈`, answered && String(fb).includes("ok"), `${q.type} -> ${fb}`);
  // 等 DOM 状态更新完毕
  await sleep(200);
  if (step.key === "explain") {
    // 提交后 "完成关卡" 按钮出现在最后一步
    await ev(`[...document.querySelectorAll(".level-nav .btn")].find((b) => b.textContent.includes("完成关卡"))?.click()`);
    await sleep(900);
    const done = await ev(`document.body.innerText.includes("关卡完成")`);
    check("完成关卡并显示结果页", done);
  }
}

// 4. 地图上该关卡显示已完成
await send("Page.navigate", { url: BASE + "/" });
await sleep(1400);
const stars = await ev(`document.querySelector(".spark-pill")?.textContent || ""`);
check("首页星火数更新", /\d+ 星火/.test(stars), stars.trim());

// 5. 跨家庭隔离（另一个账号访问该孩子）
const iso = await ev(`(async () => {
  const email = "e2e" + Date.now() + "@test.local";
  const reg = await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password:"Test12345!",name:"E2E",consent:true})});
  const r = await fetch("/api/children/${childId}/map");
  const r2 = await fetch("/api/children/${childId}/report?period=all");
  return { reg: reg.ok, map: r.status, report: r2.status };
})()`);
check("跨家庭访问被拒绝", iso.reg && iso.map === 404 && iso.report === 404, JSON.stringify(iso));

// 6. 小芽游戏岛 /play 与 6 个进阶挑战关
await send("Page.navigate", { url: BASE + "/play" });
await sleep(1300);
const challengeTitles = { training: "外星生物训练站", bridge: "造桥指令工坊", evidence: "证据追踪局", route: "电量配送挑战", fairness: "公平测试实验室", story: "绘本导演挑战" };
const hubOk = await ev(`document.body.innerText.includes("进阶挑战") && ${JSON.stringify(Object.values(challengeTitles))}.every((t) => document.body.innerText.includes(t))`);
check("/play 显示 6 张进阶挑战卡片", hubOk);

for (const [id, title] of Object.entries(challengeTitles)) {
  await send("Page.navigate", { url: `${BASE}/play/challenge/${id}` });
  await sleep(1000);
  const ok = await ev(`(document.querySelector("h1")?.textContent || "").includes(${JSON.stringify(title)})`);
  check(`挑战关 ${id} 可打开`, ok);
}

// route：键盘方向键规划一步 + 小芽估计提示（失败/提示分支）
await send("Page.navigate", { url: `${BASE}/play/challenge/route` });
await sleep(1100);
await ev(`document.querySelector(".ch-board-route")?.focus()`);
await ev(`(() => { const el = document.querySelector(".ch-board-route"); el?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); })()`);
await sleep(300);
check("route 方向键可规划路线", await ev(`document.body.innerText.includes("已选 1 步")`));
await ev(`[...document.querySelectorAll(".ch-dock-btn")].find((b) => b.textContent.includes("小芽估计"))?.click()`);
await sleep(250);
check("route 小芽估计给出下一步提示", await ev(`document.body.innerText.includes("小芽估计：")`));

// training：点样本卡切换标签 → 开始训练 → 等待 6 只测试生物逐个出结果
await send("Page.navigate", { url: `${BASE}/play/challenge/training` });
await sleep(1100);
await ev(`(() => { const el = document.querySelector(".ch-sample"); el?.dispatchEvent(new MouseEvent("click", { bubbles: true })); })()`);
await sleep(250);
await ev(`document.querySelector(".ch-action")?.click()`);
await sleep(3600);
check("training 训练并测试后给出反馈", await ev(`!!document.querySelector(".ch-feedback")`));

// evidence：圈一条证据 → 选「矛盾」→ 提交（失败分支也有具体提示）
await send("Page.navigate", { url: `${BASE}/play/challenge/evidence` });
await sleep(1100);
await ev(`document.querySelector(".ch-ev-card")?.click()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".ch-dock-btn")].find((b) => b.textContent.includes("矛盾"))?.click()`);
await sleep(200);
await ev(`document.querySelector(".ch-action")?.click()`);
await sleep(350);
check("evidence 圈证据并提交后给出反馈", await ev(`!!document.querySelector(".ch-feedback")`));

// bridge：选支撑 0 个 → 测试 → 失败（塌）分支给具体原因
await send("Page.navigate", { url: `${BASE}/play/challenge/bridge` });
await sleep(1100);
await ev(`[...document.querySelectorAll(".ch-dock-btn")].find((b) => b.textContent.includes("支撑"))?.click()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".ch-opt")].find((b) => b.textContent.trim() === "0 个")?.click()`);
await sleep(200);
await ev(`document.querySelector(".ch-action")?.click()`);
await sleep(1700);
check("bridge 失败后给出具体失败原因", await ev(`(document.querySelector(".ch-feedback")?.textContent || "").includes("支撑")`));

// fairness：选均衡补充 → 重新测试 → 选解释 B → 通过
await send("Page.navigate", { url: `${BASE}/play/challenge/fairness` });
await sleep(1100);
await ev(`[...document.querySelectorAll(".ch-dock-btn")].find((b) => b.textContent.includes("均衡补充"))?.click()`);
await sleep(200);
await ev(`document.querySelector(".ch-action")?.click()`);
await sleep(300);
await ev(`[...document.querySelectorAll(".ch-opt-line")].find((b) => b.textContent.includes("3 倍"))?.click()`);
await sleep(300);
check("fairness 均衡补充 + 正确解释后通过", await ev(`document.body.innerText.includes("说得对")`));

// story：选一张修改卡 → 预览 → 通过
await send("Page.navigate", { url: `${BASE}/play/challenge/story` });
await sleep(1100);
await ev(`document.querySelector(".ch-dock-btn")?.click()`);
await sleep(200);
await ev(`document.querySelector(".ch-dock-btn")?.click()`);
await sleep(200);
await ev(`document.querySelector(".ch-opt")?.click()`);
await sleep(200);
await ev(`document.querySelector(".ch-action")?.click()`);
await sleep(350);
check("story 预览新分镜后显示检查结果", await ev(`!!document.querySelector(".ch-feedback")`));

// 7. 分龄系统：3–5 看不到 3 步步骤、看到示范提示；9–12 通关后出现「说说你的理由」
await send("Page.navigate", { url: BASE + "/play" });
await sleep(1200);
await ev(`[...document.querySelectorAll(".band-pill")].find((b) => b.textContent.includes("3-5"))?.click()`);
await sleep(350);
check("切换到 3–5 阶段后显示「建议玩 3–5 分钟」", await ev(`document.body.innerText.includes("建议玩 3–5 分钟")`));
await send("Page.navigate", { url: `${BASE}/play/challenge/route` });
await sleep(1100);
check("3–5 阶段：有示范提示、看不到 3 步步骤", await ev(`!!document.querySelector(".ch-demo-hint") && !document.querySelector(".ch-steps")`));
await send("Page.navigate", { url: BASE + "/play" });
await sleep(1000);
await ev(`[...document.querySelectorAll(".band-pill")].find((b) => b.textContent.includes("9-12"))?.click()`);
await sleep(350);
await send("Page.navigate", { url: `${BASE}/play/challenge/fairness` });
await sleep(1200);
const whyShown = await ev(`document.body.innerText.includes("说说你的理由")`);
if (!whyShown) {
  await ev(`[...document.querySelectorAll(".ch-dock-btn")].find((b) => b.textContent.includes("均衡补充"))?.click()`);
  await sleep(200);
  await ev(`document.querySelector(".ch-action")?.click()`);
  await sleep(300);
  await ev(`[...document.querySelectorAll(".ch-opt-line")].find((b) => b.textContent.includes("3 倍"))?.click()`);
  await sleep(400);
}
check("9–12 阶段：通关后出现「说说你的理由」三选一", await ev(`document.body.innerText.includes("说说你的理由") && document.querySelectorAll(".ch-why .ch-opt-line").length === 3`));


// 6b. 免登录小游戏的难度由年龄阶段派生（不再有独立的「幼儿体验 / 小学体验」开关）
await send("Page.navigate", { url: `${BASE}/play` });
await sleep(1400);
check(
  "/play 只有一个年龄开关，没有第二套「幼儿体验 / 小学体验」",
  await ev(`!document.querySelector(".age-picker") && !document.body.innerText.includes("幼儿体验") && !document.body.innerText.includes("小学体验") && document.querySelectorAll(".band-pill").length === 3`),
);
const pickBand = async (label) => {
  await ev(`[...document.querySelectorAll(".band-pill")].find((b) => b.textContent.includes(${JSON.stringify(label)}))?.click()`);
  await sleep(400);
};
await pickBand("6-8");
await ev(`[...document.querySelectorAll(".play-game-card")].find((c) => c.textContent.includes("画画指令屋"))?.click()`);
await sleep(500);
const primaryGoal = await ev(`document.body.innerText.includes("画上 3 朵花")`);
await ev(`document.querySelector(".play-back")?.click()`);
await sleep(400);
await pickBand("3-5");
await ev(`[...document.querySelectorAll(".play-game-card")].find((c) => c.textContent.includes("画画指令屋"))?.click()`);
await sleep(500);
const littleGoal = await ev(`document.body.innerText.includes("画上 2 朵花")`);
await ev(`document.querySelector(".play-back")?.click()`);
await sleep(400);
await pickBand("9-12");
await ev(`[...document.querySelectorAll(".play-game-card")].find((c) => c.textContent.includes("教小芽分类"))?.click()`);
await sleep(500);
check(
  "小游戏难度跟着阶段变：6–8 要 3 朵花、3–5 要 2 朵花、9–12 出现「按形状 / 按颜色」",
  primaryGoal && littleGoal && (await ev(`document.body.innerText.includes("按形状") && document.body.innerText.includes("按颜色")`)),
  JSON.stringify({ primaryGoal, littleGoal }),
);
await ev(`document.querySelector(".play-back")?.click()`);
await sleep(300);

// 7. 创客工坊：三个 AI 创造模块（绘画实验室 / 故事工厂 / 发明家工作室）
await ev(`fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"parent@demo.local",password:"Demo1234!"})}).then(r=>r.ok)`);
await ev(`localStorage.setItem("vesper.currentChild", ${JSON.stringify(String(childId))})`);
await send("Page.navigate", { url: `${BASE}/workshop` });
await sleep(1400);
const tabClick = async (name) => {
  await ev(`[...document.querySelectorAll(".tab-chip")].find((b) => b.textContent.includes(${JSON.stringify(name)}))?.click()`);
  await sleep(400);
};
check("工坊有六个模板标签（含三个新模块）", await ev(`document.querySelectorAll(".tab-chip").length === 6 && ["AI 绘画实验室","AI 故事工厂","AI 发明家工作室"].every((n) => document.body.innerText.includes(n))`));

await tabClick("AI 绘画实验室");
check("绘画实验室：标明本地模拟", await ev(`document.body.innerText.includes("本地模拟 · 不是真实 AI 生成")`));
check(
  "绘画实验室：蜡笔风格是实线粗描边（不再是虚线段）",
  await ev(`(() => { const g = document.querySelector(".ws-canvas svg g[stroke-width]"); return !!g && !document.querySelector(".ws-canvas svg [stroke-dasharray]") && Number(g.getAttribute("stroke-width")) >= 4; })()`),
);
const svgBefore = await ev(`document.querySelector(".ws-canvas svg")?.outerHTML || ""`);
await ev(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "水彩")?.click()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "霓虹")?.click()`);
await sleep(200);
const svgAfter = await ev(`document.querySelector(".ws-canvas svg")?.outerHTML || ""`);
check("绘画实验室：改词卡后预览变化并更新要求文案", Boolean(svgBefore) && svgBefore !== svgAfter && (await ev(`document.body.innerText.includes("我给 AI 的要求") && document.body.innerText.includes("霓虹")`)));
check("绘画实验室：有 3 个可选难度提示", await ev(`document.querySelectorAll(".ws-hint").length === 3`));
await ev(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "发光")?.click()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("保存这一版"))?.click()`);
await sleep(1100);
check("绘画实验室：保存后出现版本记录", await ev(`document.querySelectorAll(".ws-ver").length >= 1 && document.body.innerText.includes("保存新版本")`));
await ev(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "下雨")?.click()`);
await sleep(300);
check("绘画实验室：并排对比 + 改动清单", await ev(`document.querySelectorAll(".ws-compare .ws-canvas").length === 2 && document.body.innerText.includes("改动了") && document.body.innerText.includes("细节：发光 → 下雨")`));
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("拿上一版再改改"))?.click()`);
await sleep(300);
check("绘画实验室：拿上一版再改改能把旧要求放回编辑器", await ev(`document.querySelectorAll(".ws-diff-row.none").length >= 1`));
await ev(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "霓虹")?.click()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".ws-chip")].find((b) => b.textContent === "小猫")?.click()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("保存新版本"))?.click()`);
await sleep(1100);
check("绘画实验室：再保存得到第 2 版", await ev(`document.querySelectorAll(".ws-ver").length >= 2`));

await tabClick("AI 故事工厂");
check("故事工厂：标明本地模拟生成", await ev(`document.body.innerText.includes("本地模拟生成")`));
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("生成故事板"))?.click()`);
await sleep(400);
check("故事工厂：生成固定四格故事板", await ev(`document.querySelectorAll(".ws-frame").length === 4 && document.body.innerText.includes("开场") && document.body.innerText.includes("遇到问题") && document.body.innerText.includes("想办法") && document.body.innerText.includes("结尾")`));
await ev(`(() => { const ta = document.querySelectorAll(".ws-frame textarea")[1]; const set = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set; set.call(ta, ""); ta.dispatchEvent(new Event("input", { bubbles: true })); })()`);
await sleep(250);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("检查前后逻辑"))?.click()`);
await sleep(400);
check("故事工厂：删掉正文后检查报出第 2 格的问题", await ev(`!!document.querySelector(".ws-result.bad") && document.body.innerText.includes("第 2 格") && !!document.querySelector(".ws-issue")`));
check("故事工厂：有问题时给出改这一格 / 换结局 / 重新生成", await ev(`document.body.innerText.includes("改这一格") && document.body.innerText.includes("换一个结局") && document.body.innerText.includes("重新生成")`));
await ev(`[...document.querySelectorAll(".ws-result button")].find((b) => b.textContent.includes("重新生成"))?.click()`);
await sleep(400);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("检查前后逻辑"))?.click()`);
await sleep(350);
check("故事工厂：重新生成后前后逻辑检查通过", await ev(`!!document.querySelector(".ws-result.ok")`));
await ev(`(() => { const ta = document.querySelectorAll(".ws-frame textarea")[1]; const set = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set; set.call(ta, ta.value + "小芽决定自己去找。"); ta.dispatchEvent(new Event("input", { bubbles: true })); })()`);
await sleep(200);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("检查前后逻辑"))?.click()`);
await sleep(350);
check("故事工厂：逐格改正文后仍能通过检查", await ev(`!!document.querySelector(".ws-result.ok")`));
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("保存我的故事"))?.click()`);
await sleep(1100);
check("故事工厂：保存后出现历史版本与恢复按钮", await ev(`document.querySelectorAll(".ws-ver").length >= 1 && document.body.innerText.includes("恢复这一版")`));

await tabClick("AI 发明家工作室");
check("发明家工作室：标明本地规则引擎", await ev(`document.body.innerText.includes("本地规则引擎 · 不是真实 AI 训练")`));
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("测试我的发明"))?.click()`);
await sleep(400);
check("发明家工作室：初始规则首测出现 ✗", await ev(`document.querySelectorAll(".ws-case.bad").length > 0 && document.body.innerText.includes("✗")`));
check("发明家工作室：✗ 给出小芽建议但不给答案", await ev(`document.body.innerText.includes("小芽的建议") && document.body.innerText.includes("没走对") && !document.body.innerText.includes("可以试着给「是纸、塑料或玻璃」")`));
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("添加一条规则"))?.click()`);
await sleep(150);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("添加一条规则"))?.click()`);
await sleep(200);
const rulesFilled = await ev(`(() => {
  const setSel = (el, v) => { const s = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const rows = [...document.querySelectorAll(".ws-rule")];
  const plan = [["是纸、塑料或玻璃", "放进可回收桶"], ["是果皮或菜叶", "放进厨余桶"], ["是电池或过期药品", "放进有害垃圾桶"]];
  if (rows.length !== 3) return false;
  rows.forEach((row, i) => { const [w, t] = row.querySelectorAll("select"); setSel(w, plan[i][0]); setSel(t, plan[i][1]); });
  return true;
})()`);
await sleep(300);
await ev(`[...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("测试我的发明"))?.click()`);
await sleep(400);
check("发明家工作室：改对规则后 5 条测试全部 ✓", rulesFilled && (await ev(`document.querySelectorAll(".ws-case.bad").length === 0 && document.querySelectorAll(".ws-case.good").length === 5`)));
check("发明家工作室：全过后保存按钮可用", await ev(`!([...document.querySelectorAll(".btn")].find((b) => b.textContent.includes("保存我的小发明"))?.disabled)`));
await ev(`[...document.querySelectorAll(".ws-btn, .btn")].find((b) => b.textContent.includes("保存我的小发明"))?.click()`);
await sleep(1100);
check("发明家工作室：保存后出现版本记录", await ev(`document.querySelectorAll(".ws-ver").length >= 1`));

const wsAudit = await ev(`(async () => {
  const list = await fetch("/api/children/${childId}/projects").then(r => r.json()).then(j => j.data);
  const tpls = list.map((p) => p.template).sort();
  const inv = list.find((p) => p.template === "inventor");
  const full = inv ? await fetch("/api/projects/" + inv.id).then(r => r.json()).then(j => j.data) : null;
  const paint = list.find((p) => p.template === "paintlab");
  const paintFull = paint ? await fetch("/api/projects/" + paint.id).then(r => r.json()).then(j => j.data) : null;
  return {
    tpls,
    invDecl: full?.revisions?.[0]?.declaration || "",
    invRules: full?.data?.rules?.length || 0,
    paintRevisions: paintFull?.revisions?.length || 0,
    paintReason: paintFull?.revisions?.[0]?.reason || "",
  };
})()`);
check(
  "工坊接口能读回三个新模板作品并带声明与多版本",
  ["inventor", "paintlab", "storyfactory"].every((t) => wsAudit.tpls.includes(t)) && wsAudit.invDecl.includes("本地规则引擎") && wsAudit.invRules === 3 && wsAudit.paintRevisions >= 2 && wsAudit.paintReason.includes("第"),
  JSON.stringify(wsAudit),
);

check("浏览器无 console 错误", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));

// 清理测试数据
await ev(`fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"parent@demo.local",password:"Demo1234!"})}).then(()=>fetch("/api/children/${childId}",{method:"DELETE"})).then(r=>r.ok)`);


ws.close();
proc.kill();
const failed = results.filter((r) => !r.ok);
console.log(`\n结果：${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);
