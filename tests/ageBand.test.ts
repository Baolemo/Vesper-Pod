import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BANDS,
  BAND_IDS,
  GAME_HINTS,
  WHY_PROMPTS,
  bandFromGrade,
  hintFor,
  judgeWhy,
  modeForBand,
  normalizeBand,
  whyInsight,
  whyPrompt,
  type WhyChoice,
} from "../web/src/lib/ageBand.ts";
import { GAME_ORDER } from "../web/src/lib/challenges.ts";

test("bandFromGrade：1–2 年级 → 6-8，3–6 年级 → 9-12", () => {
  assert.equal(bandFromGrade(1), "6-8");
  assert.equal(bandFromGrade(2), "6-8");
  assert.equal(bandFromGrade(3), "9-12");
  assert.equal(bandFromGrade(6), "9-12");
});

test("normalizeBand：只接受 3-5 / 6-8 / 9-12", () => {
  assert.equal(normalizeBand("3-5"), "3-5");
  assert.equal(normalizeBand("6-8"), "6-8");
  assert.equal(normalizeBand("9-12"), "9-12");
  assert.equal(normalizeBand("4-6"), null);
  assert.equal(normalizeBand(""), null);
  assert.equal(normalizeBand(null), null);
  assert.equal(normalizeBand(9), null);
});

test("BANDS 字段：阶段名称、时长、hintMode、showSteps、minTouchPx、askWhy 三档各不相同", () => {
  assert.equal(BAND_IDS.length, 3);
  assert.equal(BANDS["3-5"].name, "萌芽探索期");
  assert.equal(BANDS["6-8"].name, "能力启蒙期");
  assert.equal(BANDS["9-12"].name, "创造进阶期");
  assert.equal(BANDS["3-5"].session, "3–5 分钟");
  assert.equal(BANDS["6-8"].session, "8–12 分钟");
  assert.equal(BANDS["9-12"].session, "15–25 分钟");
  assert.equal(BANDS["3-5"].hintMode, "demo");
  assert.equal(BANDS["6-8"].hintMode, "guided");
  assert.equal(BANDS["9-12"].hintMode, "challenge");
  assert.equal(BANDS["3-5"].showSteps, false);
  assert.equal(BANDS["6-8"].showSteps, true);
  assert.equal(BANDS["9-12"].showSteps, true);
  assert.equal(BANDS["3-5"].minTouchPx, 56);
  assert.equal(BANDS["6-8"].minTouchPx, 48);
  assert.equal(BANDS["9-12"].askWhy, true);
  assert.equal(BANDS["6-8"].askWhy, false);
});

test("hintFor：六款游戏的三档提示互不相同，3–5 的示范句不超过 20 字", () => {
  for (const gameId of GAME_ORDER) {
    const seen = new Set<string>();
    for (const band of BAND_IDS) {
      const hint = hintFor(band, gameId);
      assert.ok(hint.length > 0, `${gameId} ${band} 应有提示`);
      assert.equal(hint, GAME_HINTS[gameId][band]);
      seen.add(hint);
    }
    assert.equal(seen.size, 3, `${gameId} 三个阶段的提示应互不相同`);
    assert.ok(hintFor("3-5", gameId).length <= 20, `${gameId} 的 3–5 示范句过长：${hintFor("3-5", gameId)}`);
  }
});

test("whyPrompt：每款游戏都是 3 选 1，judgeWhy 只对正确答案为 true，insight 文案含对错", () => {
  for (const gameId of GAME_ORDER) {
    const prompt = whyPrompt(gameId);
    assert.equal(prompt.options.length, 3);
    assert.ok(prompt.options.some((o) => o.id === prompt.answer), `${gameId} 的答案必须出现在选项里`);
    assert.ok(prompt.question.length > 0);
    assert.ok(prompt.explain.length > 0);
    for (const choice of ["A", "B", "C"] as WhyChoice[]) {
      assert.equal(judgeWhy(gameId, choice), choice === prompt.answer);
    }
    assert.ok(whyInsight(gameId, prompt.answer).includes("答对"));
    const wrong = (["A", "B", "C"] as WhyChoice[]).find((c) => c !== prompt.answer) as WhyChoice;
    assert.ok(whyInsight(gameId, wrong).includes("答错"));
  }
  assert.equal(WHY_PROMPTS.training.answer, "B");
  assert.equal(WHY_PROMPTS.bridge.answer, "C");
});

test("modeForBand：3–5 用 little 版小游戏，6–8 与 9–12 用 primary 版", () => {
  assert.equal(modeForBand("3-5"), "little");
  assert.equal(modeForBand("6-8"), "primary");
  assert.equal(modeForBand("9-12"), "primary");
  for (const band of BAND_IDS) {
    assert.ok(["little", "primary"].includes(modeForBand(band)));
  }
});
