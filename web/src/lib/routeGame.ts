export type Cell = [number, number];

export interface MapLevel {
  id: number;
  rows: number;
  cols: number;
  walls: Cell[];
  start: Cell;
  goal: Cell;
  battery: number;
  optimal: number;
}

export const MAPS: MapLevel[] = [
  { id: 1, rows: 5, cols: 6, walls: [[0, 2], [1, 2], [1, 4], [3, 1], [3, 3], [3, 4]], start: [4, 0], goal: [1, 5], battery: 10, optimal: 8 },
  { id: 2, rows: 6, cols: 6, walls: [[0, 4], [1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [4, 3], [4, 4]], start: [5, 0], goal: [0, 5], battery: 12, optimal: 10 },
  { id: 3, rows: 5, cols: 7, walls: [[0, 4], [0, 5], [1, 1], [2, 2], [2, 4], [2, 6], [3, 2], [4, 1], [4, 2], [4, 3], [4, 4]], start: [4, 0], goal: [0, 6], battery: 14, optimal: 12 },
];

export function cellKey(c: Cell): string {
  return `${c[0]},${c[1]}`;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

export function isWall(m: MapLevel, c: Cell): boolean {
  return m.walls.some((w) => w[0] === c[0] && w[1] === c[1]);
}

export function inBounds(m: MapLevel, c: Cell): boolean {
  return c[0] >= 0 && c[0] < m.rows && c[1] >= 0 && c[1] < m.cols;
}

export function isAdjacent(a: Cell, b: Cell): boolean {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
}

export function manhattan(a: Cell, b: Cell): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
}

export function neighbors(m: MapLevel, c: Cell): Cell[] {
  const out: Cell[] = [];
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const n: Cell = [c[0] + dr, c[1] + dc];
    if (inBounds(m, n) && !isWall(m, n)) out.push(n);
  }
  return out;
}

export function shortestPath(m: MapLevel): Cell[] {
  const startKey = cellKey(m.start);
  const prev = new Map<string, string>();
  const visited = new Set<string>([startKey]);
  const queue: Cell[] = [m.start];
  while (queue.length) {
    const cur = queue.shift() as Cell;
    if (sameCell(cur, m.goal)) break;
    for (const n of neighbors(m, cur)) {
      const k = cellKey(n);
      if (visited.has(k)) continue;
      visited.add(k);
      prev.set(k, cellKey(cur));
      queue.push(n);
    }
  }
  const goalKey = cellKey(m.goal);
  if (!visited.has(goalKey)) return [];
  const path: Cell[] = [];
  let k: string | undefined = goalKey;
  while (k) {
    const [r, c] = k.split(",").map(Number);
    path.unshift([r, c]);
    k = prev.get(k);
  }
  return path;
}

export type PlanProblem = "notAdjacent" | "wall" | "repeat" | "notAtGoal";

export function validatePlan(m: MapLevel, path: Cell[]): { ok: boolean; reason?: PlanProblem } {
  if (!path.length || !sameCell(path[0], m.start)) return { ok: false, reason: "notAdjacent" };
  const seen = new Set<string>([cellKey(path[0])]);
  for (let i = 1; i < path.length; i++) {
    const cur = path[i];
    if (!inBounds(m, cur) || isWall(m, cur)) return { ok: false, reason: "wall" };
    if (!isAdjacent(path[i - 1], cur)) return { ok: false, reason: "notAdjacent" };
    const k = cellKey(cur);
    if (seen.has(k)) return { ok: false, reason: "repeat" };
    seen.add(k);
  }
  if (!sameCell(path[path.length - 1], m.goal)) return { ok: false, reason: "notAtGoal" };
  return { ok: true };
}

export function starFor(m: MapLevel, steps: number): 0 | 1 | 2 | 3 {
  if (steps === m.optimal) return 3;
  if (steps === m.optimal + 1) return 2;
  if (steps <= m.battery) return 1;
  return 0;
}

export interface RunResult {
  ok: boolean;
  stars: 0 | 1 | 2 | 3;
  steps: number;
  message: string;
  failAt?: Cell;
  leftDistance?: number;
}

export function runPlan(m: MapLevel, path: Cell[]): RunResult {
  const steps = Math.max(0, path.length - 1);
  const valid = validatePlan(m, path);
  if (!valid.ok) {
    return { ok: false, stars: 0, steps, message: "路线还没连到终点，再调整一下。" };
  }
  if (steps > m.battery) {
    const failAt = path[m.battery];
    const d = manhattan(failAt, m.goal);
    return {
      ok: false,
      stars: 0,
      steps,
      failAt,
      leftDistance: d,
      message: `电量用完啦！你选了 ${steps} 步，可电量只有 ${m.battery}。小芽估计，从当前位置到终点至少还要 ${d} 步（横着差 + 竖着差）。`,
    };
  }
  const stars = starFor(m, steps);
  const message =
    stars === 3
      ? `太棒了！${steps} 步就是最短路线，拿到 3 颗星。`
      : steps === m.optimal + 1
        ? `到达终点！你用了 ${steps} 步，最短只要 ${m.optimal} 步。试试换一个方向绕一绕，还能更短。`
        : `到达终点！你用了 ${steps} 步，最短只要 ${m.optimal} 步。再规划一次，挑战更短的路线。`;
  return { ok: stars >= 1, stars, steps, message };
}
