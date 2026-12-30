export interface StoryOption {
  id: string;
  name: string;
}

export interface StorySpec {
  hero: string;
  place: string;
  problem: string;
  ending: string;
}

export interface StoryFrame {
  title: string;
  text: string;
  hero: string;
  need: string | null;
  fate: string | null;
  resolves: boolean;
  icon?: string;
}

export interface StoryIssue {
  frameIndex: number;
  rule: "empty" | "hero" | "item" | "ending";
  reason: string;
}

export interface StoryResult {
  ok: boolean;
  issues: StoryIssue[];
}

export interface BuiltStory {
  frames: StoryFrame[];
  iconSet: string[];
}

export const STORY_OPTIONS: Record<keyof StorySpec, StoryOption[]> = {
  hero: [
    { id: "xiaoya", name: "小芽" },
    { id: "rabbit", name: "小兔" },
    { id: "robot", name: "小机器人" },
    { id: "witch", name: "小女巫" },
  ],
  place: [
    { id: "garden", name: "花园" },
    { id: "space", name: "太空站" },
    { id: "library", name: "图书馆" },
    { id: "sea", name: "海底" },
  ],
  problem: [
    { id: "lost", name: "种子不见了" },
    { id: "rain", name: "突然下起大雨" },
    { id: "stuck", name: "小车卡住了" },
    { id: "dark", name: "灯突然灭了" },
  ],
  ending: [
    { id: "together", name: "大家一起想办法解决" },
    { id: "share", name: "把好东西分享给朋友" },
    { id: "grow", name: "耐心等待，种子发芽了" },
    { id: "learn", name: "学会了新本领" },
  ],
};

export const STORY_SLOT_NAMES: Record<keyof StorySpec, string> = {
  hero: "主角",
  place: "地点",
  problem: "遇到的问题",
  ending: "想要的结尾",
};

export const STORY_SLOTS: (keyof StorySpec)[] = ["hero", "place", "problem", "ending"];

const NEED_ITEM: Record<string, string> = {
  lost: "种子",
  rain: "雨伞",
  stuck: "小扳手",
  dark: "手电筒",
};

const PROBLEM_LINE: Record<string, string> = {
  lost: "一阵风吹来，刚找到的种子不见了！",
  rain: "刚走出门口，天上就下起了大雨。",
  stuck: "想帮忙搬东西的小车卡在门缝里，动不了了。",
  dark: "啪的一声，屋子里的灯突然灭了，黑得看不见路。",
};

const ENDING_TITLE: Record<string, string> = {
  together: "结尾",
  share: "结尾",
  grow: "结尾",
  learn: "结尾",
};

function nameOf(slot: keyof StorySpec, id: string): string {
  return STORY_OPTIONS[slot].find((o) => o.id === id)?.name ?? id;
}

export function optionName(slot: keyof StorySpec, id: string): string {
  return nameOf(slot, id);
}

export function defaultSpec(): StorySpec {
  return { hero: "xiaoya", place: "garden", problem: "lost", ending: "grow" };
}

export function normalizeSpec(input: Partial<StorySpec> | null | undefined): StorySpec {
  const base = defaultSpec();
  if (!input) return base;
  const pick = (slot: keyof StorySpec, value: unknown) => {
    const id = typeof value === "string" ? value : "";
    return STORY_OPTIONS[slot].some((o) => o.id === id) ? id : base[slot];
  };
  return {
    hero: pick("hero", input.hero),
    place: pick("place", input.place),
    problem: pick("problem", input.problem),
    ending: pick("ending", input.ending),
  };
}

function endingLine(ending: string, hero: string, place: string, item: string): string {
  if (ending === "together") return `${hero}和朋友们一起找到了${item}，大家合力把问题解决了。`;
  if (ending === "share") return `${hero}把${item}和新认识的朋友分享，大家都笑了。`;
  if (ending === "grow") return `${hero}把${item}好好收在${place}，耐心等待，终于看到了新变化。`;
  return `${hero}学会了用${item}的新本领，下次再遇到也不怕了。`;
}

export function buildStory(spec: StorySpec): BuiltStory {
  const s = normalizeSpec(spec);
  const hero = nameOf("hero", s.hero);
  const place = nameOf("place", s.place);
  const item = NEED_ITEM[s.problem];
  const frames: StoryFrame[] = [
    {
      title: "开场",
      text: `${hero}来到${place}，准备开始今天的探险。`,
      hero,
      need: null,
      fate: null,
      resolves: false,
      icon: "start",
    },
    {
      title: "遇到问题",
      text: `${PROBLEM_LINE[s.problem]}`,
      hero,
      need: null,
      fate: null,
      resolves: false,
      icon: `problem-${s.problem}`,
    },
    {
      title: "想办法",
      text: `${hero}没有放弃，在${place}里找到了${item}。`,
      hero,
      need: null,
      fate: item,
      resolves: false,
      icon: "fix",
    },
    {
      title: ENDING_TITLE[s.ending],
      text: endingLine(s.ending, hero, place, item),
      hero,
      need: item,
      fate: null,
      resolves: true,
      icon: `ending-${s.ending}`,
    },
  ];
  return { frames, iconSet: frames.map((f) => f.icon ?? "start") };
}

export function normalizeFrames(input: unknown): StoryFrame[] | null {
  if (!Array.isArray(input) || input.length !== 4) return null;
  const frames: StoryFrame[] = [];
  for (const raw of input) {
    const f = raw as Partial<StoryFrame> | null;
    if (!f || typeof f !== "object") return null;
    frames.push({
      title: String(f.title ?? ""),
      text: String(f.text ?? ""),
      hero: String(f.hero ?? ""),
      need: typeof f.need === "string" ? f.need : null,
      fate: typeof f.fate === "string" ? f.fate : null,
      resolves: Boolean(f.resolves),
      icon: typeof f.icon === "string" ? f.icon : undefined,
    });
  }
  return frames;
}

const ALL_HERO_NAMES = STORY_OPTIONS.hero.map((o) => o.name);

export function checkStoryLogic(frames: StoryFrame[]): StoryResult {
  const issues: StoryIssue[] = [];
  if (frames.length === 0) {
    return { ok: false, issues: [{ frameIndex: 0, rule: "empty", reason: "还没有故事格子" }] };
  }
  frames.forEach((f, i) => {
    if (!f.text.trim()) {
      issues.push({ frameIndex: i, rule: "empty", reason: "这一格的正文是空的，读的人会不知道发生了什么" });
    }
    if (!f.title.trim()) {
      issues.push({ frameIndex: i, rule: "empty", reason: "这一格还没有小标题" });
    }
    const wrongHero = ALL_HERO_NAMES.find((n) => n !== f.hero && f.text.includes(n));
    if (wrongHero) {
      issues.push({ frameIndex: i, rule: "hero", reason: `文字里出现了「${wrongHero}」，和这一格的主角「${f.hero}」不是同一个` });
    }
    if (f.need) {
      const found = frames.slice(0, i).some((prev) => prev.fate === f.need);
      if (!found) {
        issues.push({ frameIndex: i, rule: "item", reason: `前面还没有找到「${f.need}」，这一格却已经用上了它` });
      }
    }
  });
  const firstHero = frames[0].hero;
  frames.forEach((f, i) => {
    if (i > 0 && f.hero && f.hero !== firstHero) {
      issues.push({ frameIndex: i, rule: "hero", reason: `主角突然从「${firstHero}」变成了「${f.hero}」` });
    }
  });
  const last = frames[frames.length - 1];
  if (!last.resolves) {
    issues.push({ frameIndex: frames.length - 1, rule: "ending", reason: "结尾没有把事情解决掉，读的人会觉得故事没讲完" });
  }
  return { ok: issues.length === 0, issues };
}

export function storyToBook(frames: StoryFrame[]): string {
  const lines: string[] = [];
  frames.forEach((f, i) => {
    lines.push(`第 ${i + 1} 格 · ${f.title}`);
    lines.push(f.text);
    if (i < frames.length - 1) lines.push("");
  });
  return lines.join("\n");
}

export function describeSpec(spec: StorySpec): string {
  const s = normalizeSpec(spec);
  return `主角「${nameOf("hero", s.hero)}」，在「${nameOf("place", s.place)}」，遇到「${nameOf("problem", s.problem)}」，希望结尾是「${nameOf("ending", s.ending)}」。`;
}
