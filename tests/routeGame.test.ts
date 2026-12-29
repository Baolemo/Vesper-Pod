import { test } from "node:test";
import assert from "node:assert/strict";
import { MAPS, manhattan, shortestPath, starFor, validatePlan, type Cell } from "../web/src/lib/routeGame.ts";

const [map1, map2, map3] = MAPS;

test("三张地图的最短路径步数分别为 8 / 10 / 12", () => {
  assert.equal(shortestPath(map1).length - 1, 8);
  assert.equal(shortestPath(map2).length - 1, 10);
  assert.equal(shortestPath(map3).length - 1, 12);
  for (const m of MAPS) {
    assert.equal(validatePlan(m, shortestPath(m)).ok, true, `地图 ${m.id} 的最短路应当是合法路径`);
    assert.equal(m.battery, m.optimal + 2);
  }
});

test("地图 1 的标准最短路是合法 8 步路线，且 BFS 返回的也是 8 步", () => {
  const documented: Cell[] = [[4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [3, 5], [2, 5], [1, 5]];
  assert.equal(validatePlan(map1, documented).ok, true);
  assert.equal(documented.length - 1, 8);
  const found = shortestPath(map1);
  assert.equal(found.length - 1, 8);
  assert.equal(validatePlan(map1, found).ok, true);
  assert.deepEqual(found[0], map1.start);
  assert.deepEqual(found[found.length - 1], map1.goal);
});

test("地图 1 按步数计星：8→3 星，9→2 星，10→1 星，11→0 星（电量不足）", () => {
  assert.equal(starFor(map1, 8), 3);
  assert.equal(starFor(map1, 9), 2);
  assert.equal(starFor(map1, 10), 1);
  assert.equal(starFor(map1, 11), 0);
});

test("validatePlan：撞墙返回 wall，没到终点返回 notAtGoal", () => {
  const wallPath: Cell[] = [[4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [1, 2]];
  const r1 = validatePlan(map1, wallPath);
  assert.equal(r1.ok, false);
  assert.equal(r1.reason, "wall");

  const shortPath: Cell[] = [[4, 0], [4, 1], [4, 2]];
  const r2 = validatePlan(map1, shortPath);
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, "notAtGoal");

  const repeatPath: Cell[] = [[4, 0], [4, 1], [4, 0]];
  assert.equal(validatePlan(map1, repeatPath).reason, "repeat");

  const jumpPath: Cell[] = [[4, 0], [4, 2]];
  assert.equal(validatePlan(map1, jumpPath).reason, "notAdjacent");
});

test("曼哈顿距离（小芽的估计）", () => {
  assert.equal(manhattan([4, 0], [1, 5]), 8);
  assert.equal(manhattan([2, 3], [1, 5]), 3);
});
