import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INVENTOR_TOPICS,
  MAX_RULES,
  addRule,
  getTopic,
  normalizeRules,
  removeRule,
  runRules,
  scoreRules,
  suggestNext,
  updateRule,
  type InventorRule,
} from "../web/src/lib/inventorStudio.ts";

function solve(topicId: string): InventorRule[] {
  const topic = getTopic(topicId);
  const byInput = new Map<string, string>();
  for (const c of topic.cases) {
    if (c.expect === topic.defaultAction) continue;
    byInput.set(c.input, c.expect);
  }
  const rules: InventorRule[] = [];
  for (const [when, then] of byInput) rules.push({ when, then });
  return rules;
}

test("inventorStudio：两个选题，每个有 5–8 条测试情况，规则上限 3 条", () => {
  assert.equal(INVENTOR_TOPICS.length, 2);
  for (const t of INVENTOR_TOPICS) {
    assert.ok(t.cases.length >= 5 && t.cases.length <= 8, `${t.title} 测试情况数量应为 5–8 条`);
    assert.equal(t.maxRules, MAX_RULES);
    assert.ok(t.conditions.length >= 3);
    assert.ok(t.actions.length >= 3);
    for (const c of t.cases) {
      assert.ok(t.conditions.includes(c.input), `${c.id} 的输入要在条件词卡里`);
      assert.ok(t.actions.includes(c.expect), `${c.id} 的期望要在动作词卡里`);
    }
  }
});

test("inventorStudio：初始给的规则一定过不了测试（出现 ✗）", () => {
  for (const topic of INVENTOR_TOPICS) {
    const results = runRules(topic.initialRules, topic);
    const failed = results.filter((r) => !r.ok);
    assert.ok(failed.length > 0, `${topic.title} 初始规则应当有失败的情况`);
    assert.equal(scoreRules(topic.initialRules, topic).allPass, false);
    const first = failed[0];
    assert.notEqual(first.output, first.expect);
  }
});

test("inventorStudio：改对以后全部通过，而且不需要超过 3 条规则", () => {
  for (const topic of INVENTOR_TOPICS) {
    const rules = solve(topic.id);
    assert.ok(rules.length <= topic.maxRules, `${topic.title} 的解法应在 3 条规则内：${JSON.stringify(rules)}`);
    const results = runRules(rules, topic);
    assert.equal(results.every((r) => r.ok), true, JSON.stringify(results.filter((r) => !r.ok)));
    const score = scoreRules(rules, topic);
    assert.equal(score.allPass, true);
    assert.equal(score.pass, topic.cases.length);
    assert.equal(score.total, topic.cases.length);
    for (const r of results) {
      if (r.expect === topic.defaultAction) assert.equal(r.fired, null, `${r.item} 用默认动作就够`);
      else assert.ok(r.fired, `${r.item} 应当由某条规则处理`);
      assert.equal(r.output, r.expect);
    }
  }
});

test("inventorStudio：没有规则命中时用默认动作，并且先写的规则优先", () => {
  const topic = getTopic("sorting");
  const empty = runRules([], topic);
  assert.equal(empty.every((r) => r.fired === null), true);
  assert.equal(empty.every((r) => r.output === topic.defaultAction), true);
  assert.equal(empty.filter((r) => r.ok).length, 1);

  const rules: InventorRule[] = [
    { when: "是纸、塑料或玻璃", then: "放进其他垃圾桶" },
    { when: "是纸、塑料或玻璃", then: "放进可回收桶" },
  ];
  const results = runRules(rules, topic);
  assert.equal(results[0].output, "放进其他垃圾桶");
  assert.equal(results[0].fired, rules[0]);
  assert.equal(results[0].ok, false);
});

test("inventorStudio：suggestNext 指出哪条没走对、建议改哪里，但不直接说出答案", () => {
  const topic = getTopic("sorting");
  const hint = suggestNext(topic.initialRules, topic);
  assert.equal(hint.includes("作业本"), true);
  assert.equal(hint.includes("没走对"), true);
  assert.equal(hint.includes("放进可回收桶"), false, "不能直接把正确答案说出来");
  assert.equal(hint.includes("已经有一条规则"), true);

  const fresh = suggestNext([], topic);
  assert.equal(fresh.includes("加一条新规则"), true);
  assert.equal(fresh.includes("放进可回收桶"), false);

  const capped = topic.conditions.slice(1, 1 + MAX_RULES).map((when) => ({ when, then: topic.actions[1] }));
  const hint2 = suggestNext(capped, topic);
  assert.equal(hint2.includes("最多只能写 3 条"), true);
  assert.equal(hint2.includes("放进可回收桶"), false);

  const solved = suggestNext(solve("sorting"), topic);
  assert.equal(solved.includes("都走对了"), true);
});

test("inventorStudio：规则可以增删改，不会超过 3 条，也不会收下不认识的词卡", () => {
  const topic = getTopic("classroom");
  let rules = topic.initialRules.map((r) => ({ ...r }));
  rules = addRule(rules, topic);
  rules = addRule(rules, topic);
  assert.equal(rules.length, 3);
  assert.equal(addRule(rules, topic).length, 3);

  rules = updateRule(rules, 1, { when: "有人大声说话", then: "提醒大家安静" });
  assert.equal(rules[1].when, "有人大声说话");
  assert.equal(rules[0].when, topic.initialRules[0].when);

  rules = removeRule(rules, 0);
  assert.equal(rules.length, 2);
  assert.equal(rules[0].when, "有人大声说话");

  const cleaned = normalizeRules(
    [
      { when: "天变暗了", then: "开灯" },
      { when: "乱填的条件", then: "开灯" },
      { when: "下课铃响了", then: "乱填的动作" },
      { when: "下课铃响了", then: "擦黑板" },
      { when: "正在上课", then: "什么都不做" },
      { when: "老师开始讲课", then: "什么都不做" },
    ],
    topic,
  );
  assert.equal(cleaned.length, 3);
  assert.deepEqual(cleaned, [
    { when: "天变暗了", then: "开灯" },
    { when: "下课铃响了", then: "擦黑板" },
    { when: "正在上课", then: "什么都不做" },
  ]);
  assert.deepEqual(normalizeRules(null, topic), topic.initialRules);
});
