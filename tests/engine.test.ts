import { test } from "node:test";
import assert from "node:assert/strict";
import { clampHeartbeat, computeAccuracy, gradeQuestion, simulateClassifier, starsFor } from "../server/src/engine.ts";

test("single_choice 评分", () => {
  const q = { id: "q1", type: "single_choice" as const, payload: { options: [] }, answer: "会聊天的智能音箱" };
  assert.equal(gradeQuestion(q, "会聊天的智能音箱").correct, true);
  assert.equal(gradeQuestion(q, "手电筒").correct, false);
});

test("multi_select 评分与顺序无关", () => {
  const q = { id: "q2", type: "multi_select" as const, payload: {}, answer: ["清晰", "标签正确", "多样"] };
  assert.equal(gradeQuestion(q, ["多样", "清晰", "标签正确"]).correct, true);
  assert.equal(gradeQuestion(q, ["清晰", "标签正确"]).correct, false);
  assert.equal(gradeQuestion(q, ["清晰", "标签正确", "多样", "重复"]).correct, false);
});

test("matching 评分", () => {
  const q = { id: "q3", type: "matching" as const, payload: {}, answer: { 角色: "告诉 AI 它是谁", 任务: "告诉 AI 要做什么" } };
  assert.equal(gradeQuestion(q, { 角色: "告诉 AI 它是谁", 任务: "告诉 AI 要做什么" }).correct, true);
  assert.equal(gradeQuestion(q, { 角色: "告诉 AI 要做什么", 任务: "告诉 AI 它是谁" }).correct, false);
});

test("ordering 评分要求顺序完全一致", () => {
  const q = { id: "q4", type: "ordering" as const, payload: {}, answer: ["先看结果", "说出问题", "提出修改"] };
  assert.equal(gradeQuestion(q, ["先看结果", "说出问题", "提出修改"]).correct, true);
  assert.equal(gradeQuestion(q, ["说出问题", "先看结果", "提出修改"]).correct, false);
});

test("drag_classify 评分", () => {
  const q = { id: "q5", type: "drag_classify" as const, payload: {}, answer: { 橘猫: "猫", 金毛: "狗" } };
  assert.equal(gradeQuestion(q, { 橘猫: "猫", 金毛: "狗" }).correct, true);
  assert.equal(gradeQuestion(q, { 橘猫: "狗", 金毛: "狗" }).correct, false);
});

test("fill_blank 评分", () => {
  const q = { id: "q6", type: "fill_blank" as const, payload: { blanks: [{}, {}] }, answer: ["猫", "猫"] };
  assert.equal(gradeQuestion(q, ["猫", "猫"]).correct, true);
  assert.equal(gradeQuestion(q, ["猫"]).correct, false);
});

test("hotspot 评分", () => {
  const q = { id: "q7", type: "hotspot" as const, payload: { spots: [] }, answer: ["paw", "ear", "poster"] };
  assert.equal(gradeQuestion(q, ["poster", "paw", "ear"]).correct, true);
  assert.equal(gradeQuestion(q, ["paw", "ear"]).correct, false);
});

test("prompt_builder 评分：每个槽位都要选到合格选项", () => {
  const q = {
    id: "q8",
    type: "prompt_builder" as const,
    payload: {
      slots: [
        { key: "role", options: [{ text: "儿童插画师", ok: true }, { text: "随便", ok: false }] },
        { key: "detail", options: [{ text: "夜空和星星", ok: true }, { text: "没有", ok: false }] },
      ],
    },
    answer: { role: ["儿童插画师"], detail: ["夜空和星星"] },
  };
  assert.equal(gradeQuestion(q, { role: "儿童插画师", detail: "夜空和星星" }).correct, true);
  assert.equal(gradeQuestion(q, { role: "随便", detail: "夜空和星星" }).correct, false);
  assert.equal(gradeQuestion(q, { role: "儿童插画师" }).correct, false);
});

test("canvas_draw 只判定完成度，不判定笔顺", () => {
  const q = { id: "q9", type: "canvas_draw" as const, payload: {}, answer: { minStrokes: 2 } };
  assert.equal(gradeQuestion(q, { strokes: 3 }).correct, true);
  assert.equal(gradeQuestion(q, { strokes: 1 }).correct, false);
});

test("sim_train 判定是否达到目标准确率", () => {
  const q = { id: "q10", type: "sim_train" as const, payload: {}, answer: { minAccuracy: 80 } };
  assert.equal(gradeQuestion(q, { achieved: 88 }).correct, true);
  assert.equal(gradeQuestion(q, { achieved: 64 }).correct, false);
});

test("训练岛规则表 table_v1", () => {
  assert.equal(computeAccuracy(4, 4), 88);
  assert.equal(computeAccuracy(3, 3), 76);
  assert.equal(computeAccuracy(2, 2), 64);
  assert.equal(computeAccuracy(1, 1), 52);
  assert.equal(computeAccuracy(4, 0), 42);
  assert.equal(computeAccuracy(0, 0), 0);
  const sim = simulateClassifier(4, 4, 3);
  assert.equal(sim.accuracy, 88);
  assert.deepEqual(sim.results.map((r) => r.correct), [true, true, true]);
  const weak = simulateClassifier(4, 0, 3);
  assert.equal(weak.accuracy, 42);
  assert.deepEqual(weak.results.map((r) => r.correct), [false, false, false]);
});

test("星星规则与心跳上限", () => {
  assert.equal(starsFor(true, true), 3);
  assert.equal(starsFor(true, false), 2);
  assert.equal(starsFor(false, false), 1);
  assert.equal(clampHeartbeat(9999), 120);
  assert.equal(clampHeartbeat(-5), 0);
});
