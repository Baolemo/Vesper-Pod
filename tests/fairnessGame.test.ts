import { test } from "node:test";
import assert from "node:assert/strict";
import { INITIAL, OUTCOMES, evaluate, gapPercent, isFair } from "../web/src/lib/fairnessGame.ts";

test("初始状态：蓝 90%、橙 50%，差距 40 个百分点，样本 [30, 10]", () => {
  assert.equal(INITIAL.blue * 10, 90);
  assert.equal(INITIAL.orange * 10, 50);
  assert.equal(gapPercent(INITIAL), 40);
  assert.deepEqual(INITIAL.samples, [30, 10]);
});

test("三种补充样本方案的数值：blue 50、orange 20、balanced 0（百分点）", () => {
  assert.equal(gapPercent(OUTCOMES.blue), 50);
  assert.equal(OUTCOMES.blue.orange * 10, 40);
  assert.deepEqual(OUTCOMES.blue.samples, [36, 10]);
  assert.equal(isFair(OUTCOMES.blue), false);
  assert.equal(isFair(OUTCOMES.balanced), true);

  assert.equal(gapPercent(OUTCOMES.orange), 20);
  assert.equal(OUTCOMES.orange.orange * 10, 70);
  assert.deepEqual(OUTCOMES.orange.samples, [30, 16]);

  assert.equal(gapPercent(OUTCOMES.balanced), 0);
  assert.equal(OUTCOMES.balanced.orange * 10, 90);
  assert.deepEqual(OUTCOMES.balanced.samples, [36, 16]);
});

test("选 balanced + 解释 B 通过；选 balanced + 解释 A 不通过并给 A 反馈；选 orange + 解释 B 不通过", () => {
  const pass = evaluate("balanced", "B");
  assert.equal(pass.solved, true);
  assert.equal(pass.gapPercent, 0);

  const wrongA = evaluate("balanced", "A");
  assert.equal(wrongA.solved, false);
  assert.equal(wrongA.feedback, "机器人不会因为颜色学得慢，是它见过的橙色样本太少了。");

  const wrongC = evaluate("balanced", "C");
  assert.equal(wrongC.solved, false);
  assert.equal(wrongC.feedback, "两组做的是同一套题，问题出在学的时候。");

  const orangeB = evaluate("orange", "B");
  assert.equal(orangeB.solved, false);
  assert.equal(orangeB.gapPercent, 20);
  assert.ok(orangeB.feedback.includes("20"));
});
