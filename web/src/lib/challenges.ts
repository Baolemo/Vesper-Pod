export type GameId = "training" | "bridge" | "evidence" | "route" | "fairness" | "story";

export interface GameMeta {
  title: string;
  skill: string;
  age: string;
  level: string;
  subtitle: string;
}

export const GAME_ORDER: GameId[] = ["training", "bridge", "evidence", "route", "fairness", "story"];

export const GAME_META: Record<GameId, GameMeta> = {
  training: { title: "外星生物训练站", skill: "数据与泛化", age: "6–12", level: "进阶 1", subtitle: "给样本贴标签，训练小芽认出新颜色" },
  bridge: { title: "造桥指令工坊", skill: "提示词与约束", age: "6–12", level: "进阶 2", subtitle: "用三句话描述桥：长度、材料、支撑" },
  evidence: { title: "证据追踪局", skill: "核实 AI 回答", age: "7–12", level: "进阶 2", subtitle: "先找同地点的记录，再判断支持、矛盾还是未知" },
  route: { title: "电量配送挑战", skill: "搜索与规划", age: "7–12", level: "进阶 3", subtitle: "先规划整条路线，用电量算一算够不够" },
  fairness: { title: "公平测试实验室", skill: "偏差与公平", age: "9–12", level: "进阶 3", subtitle: "看正确率、查样本量，用数据修正不公平" },
  story: { title: "绘本导演挑战", skill: "共创与迭代", age: "7–12", level: "进阶 2", subtitle: "检查三格分镜的角色、道具、顺序和时间" },
};

export const CHALLENGE_INSIGHTS: Record<GameId, string> = {
  training: "我发现了：AI 不是天生会认，它只学过你给它的样本。",
  bridge: "我发现了：要求说得越清楚，AI 才越不容易照着字面做错。",
  evidence: "我发现了：AI 说得越顺，就越要去看证据；没有证据时，可以先说「还不知道」。",
  route: "我发现了：先规划整条路线再出发，用电量算一算，就不容易走到一半没电。",
  fairness: "我发现了：AI 认得好不好，取决于你给它的样本多不多、匀不匀。",
  story: "我发现了：让 AI 讲故事要检查前后一致：角色、道具、顺序和时间。",
};

export function isGameId(v: string): v is GameId {
  return (GAME_ORDER as string[]).includes(v);
}

const BADGES_KEY = "vp.challenge.badges";

export function readChallengeBadges(): GameId[] {
  try {
    const raw = sessionStorage.getItem(BADGES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is GameId => typeof x === "string" && isGameId(x)) : [];
  } catch {
    return [];
  }
}

export function addChallengeBadge(id: GameId): GameId[] {
  const list = readChallengeBadges();
  if (!list.includes(id)) list.push(id);
  try {
    sessionStorage.setItem(BADGES_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  return list;
}

const CHILD_KEY = "vesper.currentChild";

export function readStoredChildId(): number | null {
  try {
    const raw = localStorage.getItem(CHILD_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export const CHALLENGE_LEVEL_COUNT = 3;

export function draftKey(gameId: GameId, childId: number | null): string {
  return `vesper.game.${childId ?? "guest"}.${gameId}`;
}

export interface ChallengeDraft {
  level: number;
  solved: Record<string, { stars: number; score: number; attempts: number }>;
}

export function readDraft(gameId: GameId, childId: number | null): ChallengeDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(gameId, childId));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object" || typeof d.level !== "number") return null;
    return { level: Math.min(CHALLENGE_LEVEL_COUNT - 1, Math.max(0, Math.floor(d.level))), solved: d.solved && typeof d.solved === "object" ? d.solved : {} };
  } catch {
    return null;
  }
}

export function writeDraft(gameId: GameId, childId: number | null, draft: ChallengeDraft): void {
  try {
    localStorage.setItem(draftKey(gameId, childId), JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

export function clearDraft(gameId: GameId, childId: number | null): void {
  try {
    localStorage.removeItem(draftKey(gameId, childId));
  } catch {
    /* ignore */
  }
}
