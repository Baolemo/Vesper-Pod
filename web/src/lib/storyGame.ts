export type Hero = "小芽" | "小兔";
export type TimeWord = "早晨" | "中午" | "傍晚" | "深夜";
export type Action = "出发" | "探索" | "找到种子" | "种下种子" | "浇水";

export interface Frame {
  time: TimeWord;
  place: string;
  hero: Hero;
  hasSeed: boolean;
  action: Action;
  caption: string;
}

export const TIME_RANK: Record<TimeWord, number> = { 早晨: 0, 中午: 1, 傍晚: 2, 深夜: 3 };
export const ACTION_RANK: Record<Action, number> = { 出发: 0, 探索: 1, 找到种子: 2, 种下种子: 3, 浇水: 4 };

export type StoryRule = "hero" | "seed" | "order" | "time";

export interface StoryIssue {
  panelIndex: number;
  rule: StoryRule;
  reason: string;
}

export interface StoryCheck {
  ok: boolean;
  issues: StoryIssue[];
}

export function checkStory(frames: Frame[]): StoryCheck {
  const issues: StoryIssue[] = [];
  if (frames.length === 0) return { ok: true, issues };

  const firstHero = frames[0].hero;
  frames.forEach((f, i) => {
    if (f.hero !== firstHero) issues.push({ panelIndex: i, rule: "hero", reason: "主角换了人" });
  });

  const seedFrameIdx = frames.findIndex((f) => f.action === "种下种子");
  if (seedFrameIdx >= 0) {
    const hasSeedBefore = frames.slice(0, seedFrameIdx).some((f) => f.hasSeed);
    if (!hasSeedBefore) issues.push({ panelIndex: seedFrameIdx, rule: "seed", reason: "种子凭空出现" });
  }

  for (let i = 1; i < frames.length; i++) {
    if (ACTION_RANK[frames[i].action] < ACTION_RANK[frames[i - 1].action]) {
      issues.push({ panelIndex: i, rule: "order", reason: "事件前后颠倒" });
    }
  }

  for (let i = 0; i < frames.length; i++) {
    if (frames[i].time === "深夜") issues.push({ panelIndex: i, rule: "time", reason: "时间太晚了" });
  }
  for (let i = 1; i < frames.length; i++) {
    if (TIME_RANK[frames[i].time] <= TIME_RANK[frames[i - 1].time]) {
      issues.push({ panelIndex: i, rule: "time", reason: frames[i].time === "深夜" ? "时间太晚了" : "时间倒退" });
    }
  }

  return { ok: issues.length === 0, issues };
}

export function applyCards(level: StoryLevel, picks: Record<string, string | undefined>): Frame[] {
  let frames: Frame[] = level.draft.map((f) => ({ ...f }));
  for (const card of level.cards) {
    const pick = picks[card.key];
    if (!pick) continue;
    const opt = card.options.find((o) => o.id === pick);
    if (opt) frames = opt.apply(frames);
  }
  return frames;
}

export interface StoryOption {
  id: string;
  label: string;
  apply: (frames: Frame[]) => Frame[];
}

export interface StoryCard {
  key: "role" | "prop" | "order" | "time";
  title: string;
  options: StoryOption[];
}

export interface StoryLevel {
  id: number;
  title: string;
  draft: Frame[];
  cards: StoryCard[];
}

const same = (frames: Frame[]) => frames.map((f) => ({ ...f }));
const swap = (frames: Frame[], a: number, b: number) => {
  const next = same(frames);
  const tmp = next[a];
  next[a] = next[b];
  next[b] = tmp;
  return next;
};

export const STORY_LEVELS: StoryLevel[] = [
  {
    id: 1,
    title: "种子从哪里来",
    draft: [
      { time: "早晨", place: "家", hero: "小芽", hasSeed: false, action: "出发", caption: "小芽出发去花园" },
      { time: "中午", place: "山坡", hero: "小芽", hasSeed: false, action: "探索", caption: "小芽在山坡上到处看看" },
      { time: "傍晚", place: "花园", hero: "小芽", hasSeed: true, action: "种下种子", caption: "小芽种下一颗种子" },
    ],
    cards: [
      {
        key: "prop",
        title: "道具",
        options: [
          {
            id: "prop1",
            label: "第 1 格：小芽带上种子出发",
            apply: (f) => f.map((x, i) => (i === 0 ? { ...x, hasSeed: true, caption: "小芽带上种子出发" } : { ...x })),
          },
          {
            id: "prop2",
            label: "第 2 格：小芽在山坡捡到一颗种子",
            apply: (f) => f.map((x, i) => (i === 1 ? { ...x, hasSeed: true, action: "找到种子" as Action, caption: "小芽在山坡捡到一颗种子" } : { ...x })),
          },
          { id: "prop3", label: "不用改", apply: same },
        ],
      },
      {
        key: "role",
        title: "角色",
        options: [
          { id: "role1", label: "保持小芽不变", apply: same },
          { id: "role2", label: "把小兔加进来", apply: (f) => f.map((x, i) => (i === 1 ? { ...x, hero: "小兔" as Hero } : { ...x })) },
        ],
      },
      {
        key: "order",
        title: "顺序",
        options: [
          { id: "order1", label: "顺序没问题", apply: same },
          { id: "order2", label: "交换第 2、3 格", apply: (f) => swap(f, 1, 2) },
        ],
      },
    ],
  },
  {
    id: 2,
    title: "主角怎么换了",
    draft: [
      { time: "早晨", place: "家", hero: "小芽", hasSeed: true, action: "出发", caption: "小芽带着种子出发" },
      { time: "傍晚", place: "花园", hero: "小兔", hasSeed: true, action: "种下种子", caption: "小兔把种子种下" },
      { time: "中午", place: "花园", hero: "小芽", hasSeed: true, action: "浇水", caption: "小芽给种子浇水" },
    ],
    cards: [
      {
        key: "role",
        title: "角色",
        options: [
          { id: "role1", label: "第 2 格改回小芽", apply: (f) => f.map((x, i) => (i === 1 ? { ...x, hero: "小芽" as Hero, caption: "小芽把种子种下" } : { ...x })) },
          { id: "role2", label: "不用改", apply: same },
          { id: "role3", label: "只把第 1 格改成小兔", apply: (f) => f.map((x, i) => (i === 0 ? { ...x, hero: "小兔" as Hero } : { ...x })) },
        ],
      },
      {
        key: "order",
        title: "顺序",
        options: [
          { id: "order1", label: "顺序没问题", apply: same },
          { id: "order2", label: "交换第 2、3 格", apply: (f) => swap(f, 1, 2) },
        ],
      },
      {
        key: "time",
        title: "时间",
        options: [
          { id: "time1", label: "第 2 格改中午，第 3 格改傍晚", apply: (f) => f.map((x, i) => (i === 1 ? { ...x, time: "中午" as TimeWord } : i === 2 ? { ...x, time: "傍晚" as TimeWord } : { ...x })) },
          { id: "time2", label: "三格都改成中午", apply: (f) => f.map((x) => ({ ...x, time: "中午" as TimeWord })) },
          { id: "time3", label: "不用改", apply: same },
        ],
      },
    ],
  },
  {
    id: 3,
    title: "倒着讲的故事",
    draft: [
      { time: "傍晚", place: "花园", hero: "小芽", hasSeed: true, action: "浇水", caption: "小芽给种子浇水" },
      { time: "中午", place: "花园", hero: "小芽", hasSeed: true, action: "种下种子", caption: "小芽种下种子" },
      { time: "早晨", place: "家", hero: "小芽", hasSeed: true, action: "出发", caption: "小芽出发" },
    ],
    cards: [
      {
        key: "order",
        title: "顺序",
        options: [
          { id: "order1", label: "把三格倒过来（第 3 格变开头）", apply: (f) => [f[2], f[1], f[0]].map((x) => ({ ...x })) },
          { id: "order2", label: "只交换第 1、2 格", apply: (f) => swap(f, 0, 1) },
          { id: "order3", label: "不用改", apply: same },
        ],
      },
      {
        key: "time",
        title: "时间",
        options: [
          { id: "time1", label: "不用改，倒过来后时间自然顺了", apply: same },
          { id: "time2", label: "把第 1 格改成深夜", apply: (f) => f.map((x, i) => (i === 0 ? { ...x, time: "深夜" as TimeWord } : { ...x })) },
          { id: "time3", label: "三格全改成早晨", apply: (f) => f.map((x) => ({ ...x, time: "早晨" as TimeWord })) },
        ],
      },
      {
        key: "role",
        title: "角色",
        options: [
          { id: "role1", label: "不用改", apply: same },
          { id: "role2", label: "把第 1 格改成小兔", apply: (f) => f.map((x, i) => (i === 0 ? { ...x, hero: "小兔" as Hero } : { ...x })) },
        ],
      },
    ],
  },
];
