import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PAINT_HINTS,
  PAINT_OPTIONS,
  PAINT_SLOTS,
  composePaint,
  defaultPrompt,
  describePrompt,
  diffPaint,
  normalizePrompt,
  optionLabel,
  type PaintPrompt,
} from "../web/src/lib/paintLab.ts";

test("paintLab：每个槽位都有 4–6 张词卡且 id 不重复", () => {
  for (const slot of PAINT_SLOTS) {
    const opts = PAINT_OPTIONS[slot];
    assert.ok(opts.length >= 4 && opts.length <= 6, `${slot} 词卡数量应在 4–6 之间`);
    assert.equal(new Set(opts.map((o) => o.id)).size, opts.length);
  }
  assert.equal(PAINT_HINTS.length, 3);
});

test("paintLab：composePaint 是确定性的，同样输入永远同一张画面", () => {
  const prompt = defaultPrompt();
  const a = composePaint(prompt);
  const b = composePaint({ ...prompt });
  assert.deepEqual(a, b);
  assert.deepEqual(a.sky, ["#bfe9ff", "#fff2c7"]);
  assert.equal(a.decorations.includes("glow"), true);
  assert.equal(a.light.glow, true);
  assert.equal(a.light.stroke, "crayon");
});

test("paintLab：四个槽位分别改动都会让画面变化", () => {
  const base = defaultPrompt();
  const before = composePaint(base);
  const variants: PaintPrompt[] = [
    { ...base, subject: "robot" },
    { ...base, place: "space" },
    { ...base, style: "neon" },
    { ...base, detail: "rain" },
  ];
  for (const v of variants) {
    const after = composePaint(v);
    assert.notDeepEqual(after, before, `改动 ${JSON.stringify(v)} 后画面应当变化`);
    assert.equal(diffPaint(base, v).length, 1);
  }
});

test("paintLab：detail 换成下雨后装饰和发光状态一起变", () => {
  const scene = composePaint({ subject: "cat", place: "sea", style: "watercolor", detail: "rain" });
  assert.deepEqual(scene.decorations, ["rain", "bubbles"]);
  assert.equal(scene.light.glow, false);
  assert.equal(scene.light.stroke, "soft");
  assert.deepEqual(scene.sky, ["#8fd8e8", "#2f7fa8"]);
});

test("paintLab：describePrompt 用人能读懂的词卡名字", () => {
  const text = describePrompt({ subject: "xiaoya", place: "garden", style: "crayon", detail: "glow" });
  assert.equal(text.includes("小芽"), true);
  assert.equal(text.includes("花园"), true);
  assert.equal(text.includes("蜡笔"), true);
  assert.equal(text.includes("发光"), true);
  assert.equal(optionLabel("style", "neon"), "霓虹");
});

test("paintLab：diffPaint 只列出真正改动的槽位", () => {
  const a: PaintPrompt = { subject: "xiaoya", place: "garden", style: "crayon", detail: "glow" };
  const b: PaintPrompt = { ...a, style: "watercolor", detail: "rain" };
  assert.deepEqual(diffPaint(a, b), ["风格：蜡笔 → 水彩", "细节：发光 → 下雨"]);
  assert.deepEqual(diffPaint(a, { ...a }), []);
  assert.deepEqual(diffPaint(b, a), ["风格：水彩 → 蜡笔", "细节：下雨 → 发光"]);
});

test("paintLab：normalizePrompt 把不认识的词卡换回默认值", () => {
  const p = normalizePrompt({ subject: "dragon", place: "space", style: "", detail: undefined } as unknown as PaintPrompt);
  assert.equal(p.subject, "xiaoya");
  assert.equal(p.place, "space");
  assert.equal(p.style, "crayon");
  assert.equal(p.detail, "glow");
  assert.deepEqual(normalizePrompt(null), defaultPrompt());
});
