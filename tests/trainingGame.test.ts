import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, TEST_CREATURES, cloneSamples, predict, scoreLevel, setSampleLabel } from "../web/src/lib/trainingGame.ts";

const [l1, l2, l3] = LEVELS;

function withLabel(levelIdx: number, id: string, label: "泡泡族" | "闪闪族" | null) {
  return setSampleLabel(cloneSamples(LEVELS[levelIdx].samples), id, label);
}

test("关 1：初始样本对「蓝双」的预测是 conflict／不确定", () => {
  const g = predict(TEST_CREATURES[2], l1.samples);
  assert.deepEqual(g, { label: "不确定", used: "conflict" });
});

test("关 1：加「橙单→泡泡族」得 6 分；加「橙单→闪闪族」得 2 分；加「蓝双→闪闪族」得 6 分", () => {
  assert.equal(scoreLevel(l1, withLabel(0, "orange1", "泡泡族")).correct, 6);
  assert.equal(scoreLevel(l1, withLabel(0, "orange1", "闪闪族")).correct, 2);
  assert.equal(scoreLevel(l1, withLabel(0, "blue2", "闪闪族")).correct, 6);
});

test("关 1：初始样本按算法得 4 分（颜色、触角两条规则都对时，新颜色也能靠触角认对）", () => {
  assert.equal(scoreLevel(l1, l1.samples).correct, 4);
  assert.equal(scoreLevel(l1, withLabel(0, "orange1", "泡泡族")).correct, 6);
});

test("关 2：初始 2 分；把橙单改泡泡族并给橙双贴闪闪族后 6 分", () => {
  assert.equal(scoreLevel(l2, l2.samples).correct, 2);
  const fixed = setSampleLabel(withLabel(1, "orange1", "泡泡族"), "orange2", "闪闪族");
  assert.equal(scoreLevel(l2, fixed).correct, 6);
});

test("关 3：初始 4 分；补「蓝双→泡泡族」后 6 分", () => {
  assert.equal(scoreLevel(l3, l3.samples).correct, 4);
  assert.equal(scoreLevel(l3, withLabel(2, "blue2", "泡泡族")).correct, 6);
});
