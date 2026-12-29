import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const CONTENT = resolve(import.meta.dirname, "..", "content");
const ISLANDS = ["know", "data", "train", "talk", "detect", "create"] as const;
const TYPES = ["single_choice", "multi_select", "matching", "ordering", "drag_classify", "fill_blank", "hotspot", "prompt_builder", "canvas_draw", "sim_train"];

const meta = JSON.parse(readFileSync(resolve(CONTENT, "meta.json"), "utf8"));
const files = ISLANDS.map((i) => ({ island: i, ...JSON.parse(readFileSync(resolve(CONTENT, `${i}.json`), "utf8")) }));

test("内容规模：6 岛 × 6 关 = 36 关，题目 ≥ 120 道", () => {
  assert.equal(files.length, 6);
  let levels = 0;
  let questions = 0;
  for (const f of files) {
    assert.equal(f.levels.length, 6, `${f.island} 应有 6 关`);
    levels += f.levels.length;
    questions += f.questions.length;
  }
  assert.equal(levels, 36);
  assert.ok(questions >= 120, `题目总数 ${questions} 应不少于 120`);
});

test("每关都有观察、预测、尝试、解释四个步骤", () => {
  for (const f of files) {
    for (const lv of f.levels) {
      assert.deepEqual(lv.steps.map((s: any) => s.key), ["observe", "predict", "try", "explain"], `${lv.id}`);
    }
  }
});

test("题目类型合法、每题有解析与来源，且不包含未答案化的选项", () => {
  for (const f of files) {
    for (const q of f.questions) {
      assert.ok(TYPES.includes(q.type), `${q.id} 类型 ${q.type}`);
      assert.ok(q.prompt && q.explanation, `${q.id} 缺少题干或解析`);
      assert.equal(q.status, "published");
      assert.equal(q.sourceType, "original");
      assert.ok(!JSON.stringify(q.payload).includes("isCorrect"), "payload 不应下发答案标记");
    }
  }
});

test("答案均能在 payload 中找到对应项", () => {
  for (const f of files) {
    for (const q of f.questions) {
      const p = q.payload;
      if (q.type === "single_choice") assert.ok(p.options.some((o: any) => o.text === q.answer), `${q.id}`);
      if (q.type === "multi_select") assert.ok(q.answer.every((a: string) => p.options.some((o: any) => o.text === a)), `${q.id}`);
      if (q.type === "matching") assert.ok(Object.values(q.answer).every((v: any) => p.right.some((o: any) => o.text === v)), `${q.id}`);
      if (q.type === "ordering") assert.ok(q.answer.every((a: string) => p.items.some((o: any) => o.text === a)) && q.answer.length === p.items.length, `${q.id}`);
      if (q.type === "drag_classify") for (const it of p.items) assert.ok(p.categories.some((c: any) => c.text === q.answer[it.text]), `${q.id}`);
      if (q.type === "hotspot") assert.ok(q.answer.every((a: string) => p.spots.some((s: any) => s.id === a)), `${q.id}`);
      if (q.type === "fill_blank") assert.equal(q.answer.length, p.blanks.length, `${q.id}`);
      if (q.type === "prompt_builder") for (const s of p.slots) assert.ok((q.answer[s.key] ?? []).length > 0 && s.options.some((o: any) => o.ok), `${q.id}`);
    }
  }
});

test("12 项框架指标全部被关卡覆盖", () => {
  const codes = new Set(meta.indicators.map((i: any) => i.code));
  assert.equal(codes.size, 12);
  const covered = new Set<string>();
  for (const f of files) for (const lv of f.levels) for (const c of lv.indicators) covered.add(c);
  const missing = [...codes].filter((c) => !covered.has(c as string));
  assert.deepEqual(missing, [], `未被覆盖的指标：${missing.join(",")}`);
});

test("每道评分题在对应关卡中存在，且关卡 id 一致", () => {
  for (const f of files) {
    const levelIds = new Set(f.levels.map((l: any) => l.id));
    for (const q of f.questions) {
      assert.ok(levelIds.has(q.levelId), `${q.id} 的 levelId ${q.levelId} 不存在`);
      assert.equal(q.id.startsWith(q.levelId), true, `${q.id} 应以 ${q.levelId} 开头`);
    }
    for (const lv of f.levels) {
      for (const s of lv.steps) assert.ok(f.questions.some((q: any) => q.id === s.questionId), `${lv.id} 引用了不存在的题目 ${s.questionId}`);
    }
  }
});
