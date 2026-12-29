import { test } from "node:test";
import assert from "node:assert/strict";
import { CASES, checkCase, judgeClaim } from "../web/src/lib/evidenceGame.ts";

const [c1, c2, c3] = CASES;

test("judgeClaim：三案的判定与要圈的证据和文档一致", () => {
  assert.deepEqual(judgeClaim(c1), { verdict: "矛盾", evidenceIds: ["A"] });
  assert.deepEqual(judgeClaim(c2), { verdict: "支持", evidenceIds: ["B"] });
  assert.deepEqual(judgeClaim(c3), { verdict: "未知", evidenceIds: [] });
  assert.equal(c1.answer, "矛盾");
  assert.equal(c2.answer, "支持");
  assert.equal(c3.answer, "未知");
});

test("案件 1：圈 A 选「矛盾」通过；圈 A+B 多圈了西厅记录；圈 A 选「支持」数量提示", () => {
  const pass = checkCase(c1, ["A"], "矛盾");
  assert.equal(pass.ok, true);
  assert.ok(pass.message.includes("破案"));
  assert.ok(pass.message.includes("3 块"));

  const extra = checkCase(c1, ["A", "B"], "矛盾");
  assert.equal(extra.ok, false);
  assert.equal(extra.verdictRight, true);
  assert.equal(extra.evidenceRight, false);
  assert.ok(extra.message.includes("西厅"), extra.message);

  const wrongVerdict = checkCase(c1, ["A"], "支持");
  assert.equal(wrongVerdict.ok, false);
  assert.equal(wrongVerdict.verdictRight, false);
  assert.ok(wrongVerdict.message.includes("再看看数量"), wrongVerdict.message);
});

test("案件 2：圈 B 选「支持」通过；不圈则提示要圈出依据", () => {
  const pass = checkCase(c2, ["B"], "支持");
  assert.equal(pass.ok, true);
  const missing = checkCase(c2, [], "支持");
  assert.equal(missing.ok, false);
  assert.equal(missing.verdictRight, true);
  assert.ok(missing.message.includes("圈出来"), missing.message);
});

test("案件 3：不圈选「未知」通过；圈 C 多圈无关记录；不圈选「矛盾」给出未知提示", () => {
  const pass = checkCase(c3, [], "未知");
  assert.equal(pass.ok, true);

  const extra = checkCase(c3, ["C"], "未知");
  assert.equal(extra.ok, false);
  assert.ok(extra.message.includes("全馆总数"), extra.message);

  const wrongVerdict = checkCase(c3, [], "矛盾");
  assert.equal(wrongVerdict.ok, false);
  assert.ok(wrongVerdict.message.includes("没有任何记录提到北厅"), wrongVerdict.message);
});
