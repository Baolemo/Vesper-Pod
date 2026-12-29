import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScenePrompt, classifyToy, featureLabel, trainingToys, testToys } from "../web/src/lib/play.ts";

test("形状分类缺少样本时不猜测，补充后可识别新颜色", () => {
  assert.equal(classifyToy(testToys[0], []), null);
  assert.equal(classifyToy(testToys[0], [trainingToys[0]]), null);
  assert.equal(classifyToy(testToys[0], [trainingToys[0], trainingToys[2]]), "triangle");
});

test("切换分类特征会改变同一个玩具的分类结果", () => {
  assert.equal(classifyToy(testToys[0], trainingToys, "shape"), "triangle");
  assert.equal(classifyToy(testToys[0], trainingToys, "color"), "blue");
  assert.equal(classifyToy(testToys[0], [trainingToys[0]], "color"), null);
  assert.equal(featureLabel(null), "还不会猜");
});

test("画画指令包含所选场景与数量", () => {
  assert.equal(buildScenePrompt("garden", 2), "画一幅花园的图画，画上 2 朵花。");
  assert.equal(buildScenePrompt("moon", 3), "画一幅月球的图画，画上 3 颗星星。");
});
