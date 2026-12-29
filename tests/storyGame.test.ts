import { test } from "node:test";
import assert from "node:assert/strict";
import { STORY_LEVELS, applyCards, checkStory } from "../web/src/lib/storyGame.ts";

const [l1, l2, l3] = STORY_LEVELS;

const rules = (r: { issues: { rule: string }[] }) => [...new Set(r.issues.map((i) => i.rule))].sort();

test("关 1：初始分镜 R2 种子凭空出现，其余通过", () => {
  const init = checkStory(l1.draft);
  assert.equal(init.ok, false);
  assert.deepEqual(rules(init), ["seed"]);
  const issue = init.issues.find((i) => i.rule === "seed")!;
  assert.equal(issue.panelIndex, 2);
  assert.equal(issue.reason, "种子凭空出现");
});

test("关 1 验收：道具① 或 道具② 都能修好；不改或把小兔加进来会失败", () => {
  const ok1 = checkStory(applyCards(l1, { prop: "prop1", role: "role1", order: "order1" }));
  assert.equal(ok1.ok, true);

  const ok2 = checkStory(applyCards(l1, { prop: "prop2", role: "role1", order: "order1" }));
  assert.equal(ok2.ok, true);

  const noFix = checkStory(applyCards(l1, { prop: "prop3" }));
  assert.equal(noFix.ok, false);
  assert.ok(noFix.issues.some((i) => i.rule === "seed"));

  const rabbit = checkStory(applyCards(l1, { prop: "prop1", role: "role2" }));
  assert.equal(rabbit.ok, false);
  assert.ok(rabbit.issues.some((i) => i.rule === "hero" && i.reason === "主角换了人"));
});

test("关 2：初始主角换了人且时间倒退；角色① + 时间① 修好；时间② 或 顺序② 不通过", () => {
  const init = checkStory(l2.draft);
  assert.equal(init.ok, false);
  assert.ok(rules(init).includes("hero"));
  assert.ok(rules(init).includes("time"));

  const ok = checkStory(applyCards(l2, { role: "role1", time: "time1", order: "order1" }));
  assert.equal(ok.ok, true);

  const badTime = checkStory(applyCards(l2, { role: "role1", time: "time2", order: "order1" }));
  assert.equal(badTime.ok, false);
  assert.ok(badTime.issues.some((i) => i.rule === "time"));

  const badOrder = checkStory(applyCards(l2, { role: "role1", time: "time1", order: "order2" }));
  assert.equal(badOrder.ok, false);
  assert.ok(badOrder.issues.some((i) => i.rule === "order"));
});

test("关 3：初始事件颠倒 + 时间倒退；倒过来 + 时间不改 + 角色不改通过；其余修改不通过", () => {
  const init = checkStory(l3.draft);
  assert.equal(init.ok, false);
  assert.deepEqual(rules(init), ["order", "time"]);

  const ok = checkStory(applyCards(l3, { order: "order1", time: "time1", role: "role1" }));
  assert.equal(ok.ok, true);

  const badOrder = checkStory(applyCards(l3, { order: "order2", time: "time1" }));
  assert.equal(badOrder.ok, false);

  const badNight = checkStory(applyCards(l3, { order: "order1", time: "time2" }));
  assert.equal(badNight.ok, false);
  assert.ok(badNight.issues.some((i) => i.rule === "time"));

  const badAllMorning = checkStory(applyCards(l3, { order: "order1", time: "time3" }));
  assert.equal(badAllMorning.ok, false);
  assert.ok(badAllMorning.issues.some((i) => i.rule === "time"));

  const badRole = checkStory(applyCards(l3, { order: "order1", time: "time1", role: "role2" }));
  assert.equal(badRole.ok, false);
  assert.ok(badRole.issues.some((i) => i.rule === "hero"));
});
