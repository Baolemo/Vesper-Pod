export type PaintSlot = "subject" | "place" | "style" | "detail";

export interface PaintPrompt {
  subject: string;
  place: string;
  style: string;
  detail: string;
}

export interface PaintOption {
  id: string;
  label: string;
}

export const PAINT_OPTIONS: Record<PaintSlot, PaintOption[]> = {
  subject: [
    { id: "xiaoya", label: "小芽" },
    { id: "robot", label: "机器人" },
    { id: "alien", label: "外星小生物" },
    { id: "cat", label: "小猫" },
  ],
  place: [
    { id: "garden", label: "花园" },
    { id: "space", label: "太空站" },
    { id: "sea", label: "海底" },
    { id: "library", label: "图书馆" },
  ],
  style: [
    { id: "papercut", label: "剪纸" },
    { id: "crayon", label: "蜡笔" },
    { id: "watercolor", label: "水彩" },
    { id: "neon", label: "霓虹" },
  ],
  detail: [
    { id: "glow", label: "发光" },
    { id: "rain", label: "下雨" },
    { id: "stars", label: "星星" },
    { id: "rainbow", label: "彩虹" },
  ],
};

export const PAINT_SLOT_NAMES: Record<PaintSlot, string> = {
  subject: "主体",
  place: "地点",
  style: "风格",
  detail: "细节",
};

export const PAINT_SLOTS: PaintSlot[] = ["subject", "place", "style", "detail"];

export const PAINT_HINTS: string[] = [
  "换了细节之后，画面哪些地方变了？",
  "只换风格、不改别的东西，画面哪几处不一样？",
  "如果想要「彩虹」，天空和地面的颜色该怎么选？",
];

export interface PaintScene {
  prompt: PaintPrompt;
  sky: [string, string];
  ground: string;
  subject: { kind: string; color: string; accent: string; label: string };
  decorations: string[];
  light: { glow: boolean; stroke: "solid" | "crayon" | "soft" | "neon"; strokeWidth: number; tint: string };
}

const SKY: Record<string, [string, string]> = {
  garden: ["#bfe9ff", "#fff2c7"],
  space: ["#1c1f4a", "#4f3d8a"],
  sea: ["#8fd8e8", "#2f7fa8"],
  library: ["#f3e3c2", "#c8a87a"],
};

const GROUND: Record<string, string> = {
  garden: "#8fd19e",
  space: "#6b6f9e",
  sea: "#2f8fb3",
  library: "#c8a06a",
};

const PLACE_DECOR: Record<string, string> = {
  garden: "flowers",
  space: "planets",
  sea: "bubbles",
  library: "books",
};

const SUBJECT_STYLE: Record<string, { color: string; accent: string }> = {
  xiaoya: { color: "#f7c36b", accent: "#63cfb4" },
  robot: { color: "#9fb6d9", accent: "#4a6fa5" },
  alien: { color: "#9be27a", accent: "#4f9a44" },
  cat: { color: "#f2a65a", accent: "#d9823b" },
};

const STYLE_STROKE: Record<string, { stroke: PaintScene["light"]["stroke"]; width: number; tint: string }> = {
  papercut: { stroke: "solid", width: 3, tint: "#fff6e6" },
  crayon: { stroke: "crayon", width: 4, tint: "#5b4636" },
  watercolor: { stroke: "soft", width: 2, tint: "#ffffff" },
  neon: { stroke: "neon", width: 5, tint: "#ff8bd6" },
};

function labelOf(slot: PaintSlot, id: string): string {
  return PAINT_OPTIONS[slot].find((o) => o.id === id)?.label ?? id;
}

export function optionLabel(slot: PaintSlot, id: string): string {
  return labelOf(slot, id);
}

export function defaultPrompt(): PaintPrompt {
  return { subject: "xiaoya", place: "garden", style: "crayon", detail: "glow" };
}

export function normalizePrompt(input: Partial<PaintPrompt> | null | undefined): PaintPrompt {
  const base = defaultPrompt();
  if (!input) return base;
  const pick = (slot: PaintSlot, value: unknown) => {
    const id = typeof value === "string" ? value : "";
    return PAINT_OPTIONS[slot].some((o) => o.id === id) ? id : base[slot];
  };
  return {
    subject: pick("subject", input.subject),
    place: pick("place", input.place),
    style: pick("style", input.style),
    detail: pick("detail", input.detail),
  };
}

export function composePaint(prompt: PaintPrompt): PaintScene {
  const p = normalizePrompt(prompt);
  const subj = SUBJECT_STYLE[p.subject];
  const stroke = STYLE_STROKE[p.style];
  return {
    prompt: p,
    sky: SKY[p.place],
    ground: GROUND[p.place],
    subject: { kind: p.subject, color: subj.color, accent: subj.accent, label: labelOf("subject", p.subject) },
    decorations: [p.detail, PLACE_DECOR[p.place]],
    light: { glow: p.detail === "glow", stroke: stroke.stroke, strokeWidth: stroke.width, tint: stroke.tint },
  };
}

export function describePrompt(prompt: PaintPrompt): string {
  const p = normalizePrompt(prompt);
  return `我给 AI 的要求：画「${labelOf("subject", p.subject)}」，在「${labelOf("place", p.place)}」，用「${labelOf("style", p.style)}」风格，还要「${labelOf("detail", p.detail)}」。`;
}

export function diffPaint(a: PaintPrompt, b: PaintPrompt): string[] {
  const na = normalizePrompt(a);
  const nb = normalizePrompt(b);
  const out: string[] = [];
  for (const slot of PAINT_SLOTS) {
    if (na[slot] !== nb[slot]) {
      out.push(`${PAINT_SLOT_NAMES[slot]}：${labelOf(slot, na[slot])} → ${labelOf(slot, nb[slot])}`);
    }
  }
  return out;
}
