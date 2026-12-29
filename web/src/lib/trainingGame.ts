export type Color = "blue" | "orange" | "green" | "purple";
export type Antenna = 1 | 2;
export type Family = "泡泡族" | "闪闪族";

export interface Sample {
  id: string;
  color: Color;
  antenna: Antenna;
  label: Family | null;
}

export interface Creature {
  id: string;
  color: Color;
  antenna: Antenna;
}

export type Feature = "color" | "antenna";

export interface Guess {
  label: Family | "不确定";
  used: "color" | "antenna" | "conflict" | "none" | "both";
}

export const FAMILIES: Family[] = ["泡泡族", "闪闪族"];

export const COLOR_INFO: Record<Color, { name: string; fill: string; deep: string }> = {
  blue: { name: "蓝", fill: "#6cdbd0", deep: "#2b928d" },
  orange: { name: "橙", fill: "#ffb16d", deep: "#d66e45" },
  green: { name: "绿", fill: "#9be27a", deep: "#4f9a44" },
  purple: { name: "紫", fill: "#c49bf0", deep: "#7d54b8" },
};

export const TEST_CREATURES: Creature[] = [
  { id: "t1", color: "blue", antenna: 1 },
  { id: "t2", color: "orange", antenna: 2 },
  { id: "t3", color: "blue", antenna: 2 },
  { id: "t4", color: "orange", antenna: 1 },
  { id: "t5", color: "green", antenna: 1 },
  { id: "t6", color: "purple", antenna: 2 },
];

export interface TrainingLevel {
  id: number;
  samples: Sample[];
  truth: (c: Creature) => Family;
}

const truthNormal = (c: Creature): Family => (c.antenna === 1 ? "泡泡族" : "闪闪族");
const truthReversed = (c: Creature): Family => (c.antenna === 1 ? "闪闪族" : "泡泡族");

export const LEVELS: TrainingLevel[] = [
  {
    id: 1,
    samples: [
      { id: "blue1", color: "blue", antenna: 1, label: "泡泡族" },
      { id: "blue2", color: "blue", antenna: 2, label: null },
      { id: "orange1", color: "orange", antenna: 1, label: null },
      { id: "orange2", color: "orange", antenna: 2, label: "闪闪族" },
    ],
    truth: truthNormal,
  },
  {
    id: 2,
    samples: [
      { id: "blue1", color: "blue", antenna: 1, label: "泡泡族" },
      { id: "blue2", color: "blue", antenna: 2, label: null },
      { id: "orange1", color: "orange", antenna: 1, label: "闪闪族" },
      { id: "orange2", color: "orange", antenna: 2, label: null },
    ],
    truth: truthNormal,
  },
  {
    id: 3,
    samples: [
      { id: "blue1", color: "blue", antenna: 1, label: "闪闪族" },
      { id: "blue2", color: "blue", antenna: 2, label: null },
      { id: "orange1", color: "orange", antenna: 1, label: null },
      { id: "orange2", color: "orange", antenna: 2, label: "泡泡族" },
    ],
    truth: truthReversed,
  },
];

export function cloneSamples(samples: Sample[]): Sample[] {
  return samples.map((s) => ({ ...s }));
}

export function cycleLabel(label: Family | null): Family | null {
  if (label === null) return "泡泡族";
  if (label === "泡泡族") return "闪闪族";
  return null;
}

export function setSampleLabel(samples: Sample[], id: string, label: Family | null): Sample[] {
  return samples.map((s) => (s.id === id ? { ...s, label } : s));
}

export function buildRule(samples: Sample[], feature: Feature): Map<string | number, Family> | null {
  const map = new Map<string | number, Family>();
  for (const s of samples) {
    if (!s.label) continue;
    const key = s[feature];
    const prev = map.get(key);
    if (prev && prev !== s.label) return null;
    map.set(key, s.label);
  }
  return map;
}

export function predict(t: Creature, samples: Sample[]): Guess {
  const cm = buildRule(samples, "color");
  const am = buildRule(samples, "antenna");
  const pc: Family | "不确定" = cm?.get(t.color) ?? "不确定";
  const pa: Family | "不确定" = am?.get(t.antenna) ?? "不确定";
  if (pc !== "不确定" && pa !== "不确定") {
    return pc === pa ? { label: pc, used: "both" } : { label: "不确定", used: "conflict" };
  }
  if (pc !== "不确定") return { label: pc, used: "color" };
  if (pa !== "不确定") return { label: pa, used: "antenna" };
  return { label: "不确定", used: "none" };
}

export interface ScoreDetail {
  creature: Creature;
  guess: Guess;
  truth: Family;
  ok: boolean;
}

export function scoreLevel(level: TrainingLevel, samples: Sample[]): { correct: number; detail: ScoreDetail[] } {
  const detail = TEST_CREATURES.map((creature) => {
    const guess = predict(creature, samples);
    const truth = level.truth(creature);
    return { creature, guess, truth, ok: guess.label === truth };
  });
  return { correct: detail.filter((d) => d.ok).length, detail };
}

export function resultHint(level: TrainingLevel, samples: Sample[], score: { correct: number; detail: ScoreDetail[] }): string {
  if (score.correct === 6) return "小芽学对了：看触角数量，颜色怎么换都认得出来！";
  const firstWrong = score.detail.find((d) => !d.ok);
  const used = firstWrong?.guess.used ?? "none";
  let base: string;
  if (used === "conflict" && firstWrong) {
    const pc = buildRule(samples, "color")?.get(firstWrong.creature.color) ?? "不确定";
    const pa = buildRule(samples, "antenna")?.get(firstWrong.creature.antenna) ?? "不确定";
    base = `同一只外星人，按颜色说是${pc}，按触角说是${pa}，小芽拿不定主意。`;
  } else if (used === "color") {
    base = "小芽现在只会按颜色认人，遇到没见过的新颜色就懵了。";
  } else if (used === "none") {
    base = "样本互相打架，小芽学糊涂了。给它一张没贴错的样本吧。";
  } else {
    base = "小芽学对了：看触角数量，颜色怎么换都认得出来！";
  }
  const tail = score.correct > 0 ? `猜对了 ${score.correct} 只，还有 ${6 - score.correct} 只没认出来，看看是哪几只。` : "";
  return tail ? `${base}${tail}` : base;
}
