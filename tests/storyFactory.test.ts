import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STORY_OPTIONS,
  STORY_SLOTS,
  buildStory,
  checkStoryLogic,
  defaultSpec,
  describeSpec,
  normalizeFrames,
  normalizeSpec,
  storyToBook,
  type StoryFrame,
  type StorySpec,
} from "../web/src/lib/storyFactory.ts";

test("storyFactory：四个要素各有词卡，生成的故事是固定的四格结构", () => {
  for (const slot of STORY_SLOTS) {
    assert.ok(STORY_OPTIONS[slot].length >= 3, `${slot} 至少要有 3 个选项`);
  }
  const { frames, iconSet } = buildStory(defaultSpec());
  assert.equal(frames.length, 4);
  assert.deepEqual(frames.map((f) => f.title), ["开场", "遇到问题", "想办法", "结尾"]);
  assert.equal(iconSet.length, 4);
  assert.equal(frames[2].fate, "种子");
  assert.equal(frames[3].need, "种子");
  assert.equal(frames[3].resolves, true);
});

test("storyFactory：所有组合生成出来的故事都通过逻辑检查", () => {
  let count = 0;
  for (const hero of STORY_OPTIONS.hero) {
    for (const place of STORY_OPTIONS.place) {
      for (const problem of STORY_OPTIONS.problem) {
        for (const ending of STORY_OPTIONS.ending) {
          const spec: StorySpec = { hero: hero.id, place: place.id, problem: problem.id, ending: ending.id };
          const { frames } = buildStory(spec);
          const result = checkStoryLogic(frames);
          assert.equal(result.ok, true, `${JSON.stringify(spec)} 生成了 ${JSON.stringify(result.issues)}`);
          count += 1;
        }
      }
    }
  }
  assert.equal(count, STORY_OPTIONS.hero.length * STORY_OPTIONS.place.length * STORY_OPTIONS.problem.length * STORY_OPTIONS.ending.length);
});

test("storyFactory：故事文字用到选中的主角、地点、问题与结尾", () => {
  const { frames } = buildStory({ hero: "rabbit", place: "space", problem: "rain", ending: "together" });
  const book = storyToBook(frames);
  assert.equal(book.includes("小兔"), true);
  assert.equal(book.includes("太空站"), true);
  assert.equal(book.includes("大雨"), true);
  assert.equal(book.includes("一起"), true);
  assert.equal(book.includes("第 1 格 · 开场"), true);
  assert.equal(book.includes("第 4 格 · 结尾"), true);
  assert.equal(describeSpec({ hero: "witch", place: "sea", problem: "dark", ending: "learn" }).includes("小女巫"), true);
});

test("storyFactory：逻辑检查能报出空正文、换主角、道具没找到就用上、结尾没解决", () => {
  const { frames } = buildStory(defaultSpec());
  const rules = new Set<string>();

  const blank = frames.map((f) => ({ ...f }));
  blank[1].text = "   ";
  const r1 = checkStoryLogic(blank);
  assert.equal(r1.ok, false);
  assert.equal(r1.issues.some((i) => i.rule === "empty" && i.frameIndex === 1), true);
  rules.add("empty");

  const swapped = frames.map((f) => ({ ...f }));
  swapped[2] = { ...swapped[2], text: "小兔没有放弃，在花园里找到了种子。" };
  const r2 = checkStoryLogic(swapped);
  assert.equal(r2.ok, false);
  assert.equal(r2.issues.some((i) => i.rule === "hero" && i.frameIndex === 2), true);
  rules.add("hero");

  const changedHero = frames.map((f, i) => (i === 3 ? { ...f, hero: "小兔" } : { ...f }));
  const r3 = checkStoryLogic(changedHero);
  assert.equal(r3.ok, false);
  assert.equal(r3.issues.some((i) => i.rule === "hero" && i.frameIndex === 3), true);

  const noFate = frames.map((f) => ({ ...f }));
  noFate[2] = { ...noFate[2], fate: null };
  const r4 = checkStoryLogic(noFate);
  assert.equal(r4.ok, false);
  assert.equal(r4.issues.some((i) => i.rule === "item" && i.frameIndex === 3), true);
  rules.add("item");

  const unresolved = frames.map((f) => ({ ...f }));
  unresolved[3] = { ...unresolved[3], resolves: false };
  const r5 = checkStoryLogic(unresolved);
  assert.equal(r5.ok, false);
  assert.equal(r5.issues.some((i) => i.rule === "ending" && i.frameIndex === 3), true);
  rules.add("ending");

  assert.equal(rules.size, 4);
  const failCount = (frames2: StoryFrame[]) => checkStoryLogic(frames2).issues.length;
  assert.ok(failCount(blank) >= 1);
});

test("storyFactory：normalizeFrames / normalizeSpec 对坏数据有兜底", () => {
  const { frames } = buildStory(defaultSpec());
  const back = normalizeFrames(frames);
  assert.deepEqual(back, frames);
  assert.equal(normalizeFrames([{}, {}, {}]), null);
  assert.equal(normalizeFrames("nope"), null);
  const spec = normalizeSpec({ hero: "dragon", place: "sea", problem: null as unknown as string, ending: "grow" });
  assert.equal(spec.hero, "xiaoya");
  assert.equal(spec.place, "sea");
  assert.equal(spec.problem, "lost");
  assert.equal(spec.ending, "grow");
});
