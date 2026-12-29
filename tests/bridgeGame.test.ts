import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, bridgeFeedback, buildBridgeSentence, checkBridge, type BridgePrompt } from "../web/src/lib/bridgeGame.ts";

const [l1, l2, l3] = LEVELS;

test("造桥关 1：判定的三种失败与通过（含顺序：short → collapse → overBudget）", () => {
  const r1 = checkBridge({ length: 6, material: "wood", supports: 0 }, l1);
  assert.equal(r1.reason, "collapse");
  assert.equal(r1.need, 2);

  const r2 = checkBridge({ length: 5, material: "wood", supports: 2 }, l1);
  assert.equal(r2.reason, "short");
  assert.equal(r2.shortBy, 1);

  const r3 = checkBridge({ length: 6, material: "wood", supports: 2 }, l1);
  assert.equal(r3.reason, "pass");
  assert.equal(r3.cost, 8);

  const r4 = checkBridge({ length: 6, material: "stone", supports: 1 }, l1);
  assert.equal(r4.reason, "overBudget");
  assert.equal(r4.cost, 13);
  assert.equal(r4.over, 3);

  const r5 = checkBridge({ length: 6, material: "stone", supports: 0 }, l1);
  assert.equal(r5.reason, "collapse");
  assert.equal(r5.need, 1);
});

test("造桥关 2 与关 3：标准解通过，少一个支撑会塌", () => {
  const pass2 = checkBridge({ length: 7, material: "wood", supports: 3 }, l2);
  assert.equal(pass2.reason, "pass");
  assert.equal(pass2.cost, 10);

  const col2 = checkBridge({ length: 7, material: "wood", supports: 2 }, l2);
  assert.equal(col2.reason, "collapse");
  assert.equal(col2.need, 3);

  const pass3 = checkBridge({ length: 8, material: "wood", supports: 3 }, l3);
  assert.equal(pass3.reason, "pass");
  assert.equal(pass3.cost, 11);

  const col3 = checkBridge({ length: 8, material: "wood", supports: 2 }, l3);
  assert.equal(col3.reason, "collapse");
  assert.equal(col3.need, 3);

  const over3 = checkBridge({ length: 8, material: "wood", supports: 4 }, l3);
  assert.equal(over3.reason, "pass");
  assert.equal(over3.cost, 12);
});

test("指令预览句与失败反馈文案", () => {
  const p: BridgePrompt = { length: 6, material: "wood", supports: 2 };
  assert.equal(buildBridgeSentence(p), "造一座 6 格长的木板桥，加 2 个支撑。");

  const short = bridgeFeedback({ length: 5, material: "wood", supports: 2 }, l1);
  assert.ok(short.includes("河道有 6 格宽，你只让小芽铺了 5 格，桥还差 1 格才到对岸。"), short);

  const collapse = bridgeFeedback({ length: 6, material: "wood", supports: 0 }, l1);
  assert.ok(collapse.includes("木板每 2 格就要 1 个支撑，6 格至少需要 2 个"), collapse);

  const over = bridgeFeedback({ length: 6, material: "stone", supports: 1 }, l1);
  assert.ok(over.includes("花了 13，预算只有 10，超了 3"), over);

  const pass = bridgeFeedback(p, l1);
  assert.ok(pass.includes("花费 8 / 10"));
  assert.ok(pass.includes("你这次说清了：6 格 · 木板 · 2 个支撑。"));
});
