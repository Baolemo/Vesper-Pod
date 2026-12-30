import type { GameId } from "./challenges";

export type AgeBand = "3-5" | "6-8" | "9-12";
export type HintMode = "demo" | "guided" | "challenge";

export interface BandInfo {
  id: AgeBand;
  name: string;
  age: string;
  focus: string;
  style: string;
  session: string;
  sessionMinutes: [number, number];
  hintMode: HintMode;
  showSteps: boolean;
  minTouchPx: 48 | 56;
  askWhy: boolean;
}

export const BAND_IDS: AgeBand[] = ["3-5", "6-8", "9-12"];
export const DEFAULT_BAND: AgeBand = "6-8";

export const BANDS: Record<AgeBand, BandInfo> = {
  "3-5": {
    id: "3-5",
    name: "萌芽探索期",
    age: "3–5 岁",
    focus: "认识模式、分类、指令和智能设备",
    style: "图片、声音、动画、拖拽、简单选择",
    session: "3–5 分钟",
    sessionMinutes: [3, 5],
    hintMode: "demo",
    showSteps: false,
    minTouchPx: 56,
    askWhy: false,
  },
  "6-8": {
    id: "6-8",
    name: "能力启蒙期",
    age: "6–8 岁",
    focus: "数据、规律、提示词、AI 错误",
    style: "多步骤任务、简单推理、实验",
    session: "8–12 分钟",
    sessionMinutes: [8, 12],
    hintMode: "guided",
    showSteps: true,
    minTouchPx: 48,
    askWhy: false,
  },
  "9-12": {
    id: "9-12",
    name: "创造进阶期",
    age: "9–12 岁",
    focus: "模型、偏差、核查、规划和创造",
    style: "多条件挑战、数据分析、创作工具",
    session: "15–25 分钟",
    sessionMinutes: [15, 25],
    hintMode: "challenge",
    showSteps: true,
    minTouchPx: 48,
    askWhy: true,
  },
};

export function bandFromGrade(grade: number): AgeBand {
  return grade <= 2 ? "6-8" : "9-12";
}

export function normalizeBand(v: unknown): AgeBand | null {
  return v === "3-5" || v === "6-8" || v === "9-12" ? v : null;
}

const BAND_KEY = "vesper.ageBand";

export function readLocalBand(): AgeBand {
  try {
    return normalizeBand(localStorage.getItem(BAND_KEY)) ?? DEFAULT_BAND;
  } catch {
    return DEFAULT_BAND;
  }
}

export function writeLocalBand(band: AgeBand): void {
  try {
    localStorage.setItem(BAND_KEY, band);
  } catch {
    /* ignore */
  }
}

export type GameMode = "little" | "primary";

export function modeForBand(band: AgeBand): GameMode {
  return band === "3-5" ? "little" : "primary";
}

export function sessionAdvice(band: AgeBand): string {
  const info = BANDS[band];
  return `${info.name}（${info.age}）：建议单次 ${info.session}，${info.style}为主，学习重点：${info.focus}。`;
}

export const GAME_HINTS: Record<GameId, Record<AgeBand, string>> = {
  training: {
    "3-5": "点蓝色小怪物，再点「开始训练」",
    "6-8": "试试只给蓝色单天线和橙色双天线。换颜色后会发生什么？",
    "9-12": "样本里的哪个特征才是真规律？换一种贴标签的方式验证一下。",
  },
  bridge: {
    "3-5": "先选「6 格」，再点「测试桥梁」",
    "6-8": "漏说支撑，桥会往下弯。要跨过河，还要站得稳。",
    "9-12": "最少要几个支撑才不塌？用预算算算哪种材料更划算。",
  },
  evidence: {
    "3-5": "先点写着「东厅」的记录，再点「矛盾」",
    "6-8": "先找地点相同的记录，再看数字对不对。",
    "9-12": "一条记录说的地点和数量，能证明小芽的哪句话？",
  },
  route: {
    "3-5": "点亮着的格子，一格一格走到小旗",
    "6-8": "每走一格耗 1 点电量，先用「小芽估计」算一算。",
    "9-12": "终点旁的估计值能帮你少走冤枉路，先规划再出发。",
  },
  fairness: {
    "3-5": "点「均衡补充」，再点「重新测试」",
    "6-8": "两组的训练样本数量一样多吗？补一补试试看。",
    "9-12": "两组做的是同一套题吗？差距真的来自「学得慢」吗？",
  },
  story: {
    "3-5": "点「小芽带上种子出发」，再预览",
    "6-8": "看看哪一格画了 ✗，再想想种子是从哪里来的。",
    "9-12": "角色、种子、先后、时间：哪一格打破了哪条规则？",
  },
};

export function hintFor(band: AgeBand, gameId: GameId): string {
  return GAME_HINTS[gameId][band];
}

export const YOUNG_LEVEL_HINTS: Record<string, string> = {
  know: "点一点图片就能选答案，小芽会告诉你对不对",
  data: "把东西点到对的篮子里，然后点「提交答案」",
  train: "先看看小芽怎么学，再点「开始训练」",
  talk: "选一选、拼一拼，就能给小芽下指令",
  detect: "仔细看一看，再判断小芽说得对不对",
  create: "选一个喜欢的样子，跟着步骤慢慢做",
};

export function levelHintFor(band: AgeBand, islandKey: string): string {
  if (band !== "3-5") return "";
  return YOUNG_LEVEL_HINTS[islandKey] ?? "慢慢来，每一步都可以点一点试试";
}

export type WhyChoice = "A" | "B" | "C";

export interface WhyPrompt {
  question: string;
  options: { id: WhyChoice; text: string }[];
  answer: WhyChoice;
  explain: string;
}

export const WHY_PROMPTS: Record<GameId, WhyPrompt> = {
  training: {
    question: "小芽能认出没见过的绿色外星人，最主要是因为什么？",
    options: [
      { id: "A", text: "因为它见过很多绿色" },
      { id: "B", text: "因为它学会了看触角数量这条规律" },
      { id: "C", text: "因为它记住了每一张样本卡" },
    ],
    answer: "B",
    explain: "规律看的是触角，不是颜色：颜色换了也照样认对。",
  },
  bridge: {
    question: "为什么只说「造一座桥」很容易失败？",
    options: [
      { id: "A", text: "小芽没听到河道有多宽" },
      { id: "B", text: "小芽根本不会造桥" },
      { id: "C", text: "小芽只会照字面执行，没说清的约束它不会自己补" },
    ],
    answer: "C",
    explain: "给 AI 的要求要说清长度、材料和支撑，它才不会照字面做错。",
  },
  evidence: {
    question: "「北厅有 4 块月石」为什么只能判「未知」？",
    options: [
      { id: "A", text: "因为小芽说错了" },
      { id: "B", text: "因为没有一条记录说的是北厅" },
      { id: "C", text: "因为全馆总数是 5 块" },
    ],
    answer: "B",
    explain: "没有同地点的证据，既不能当它对，也不能当它错。",
  },
  route: {
    question: "规划路线时，终点旁的「至少还要几步」有什么用？",
    options: [
      { id: "A", text: "帮我们估一估剩下的电量够不够" },
      { id: "B", text: "告诉我们终点在哪里" },
      { id: "C", text: "让机器人走得更快" },
    ],
    answer: "A",
    explain: "用曼哈顿距离估算剩余步数，就能提前判断电量够不够。",
  },
  fairness: {
    question: "蓝色机器人比橙色机器人更准，最可能的解释是？",
    options: [
      { id: "A", text: "橙色机器人天生学得慢" },
      { id: "B", text: "蓝色组的训练样本比橙色组多得多" },
      { id: "C", text: "测试题对橙色组太难" },
    ],
    answer: "B",
    explain: "两组做的是同一套测试题，差别在训练样本的数量。",
  },
  story: {
    question: "三格故事的修改里，哪一项检查的是「先后顺序」？",
    options: [
      { id: "A", text: "主角是不是同一个人" },
      { id: "B", text: "种子有没有提前出现" },
      { id: "C", text: "事件有没有前后颠倒" },
    ],
    answer: "C",
    explain: "事件顺序检查的是先后有没有颠倒。",
  },
};

export function whyPrompt(gameId: GameId): WhyPrompt {
  return WHY_PROMPTS[gameId];
}

export function judgeWhy(gameId: GameId, choice: WhyChoice): boolean {
  return WHY_PROMPTS[gameId].answer === choice;
}

export function whyInsight(gameId: GameId, choice: WhyChoice): string {
  const prompt = WHY_PROMPTS[gameId];
  return `理由题：选 ${choice}（${choice === prompt.answer ? "答对" : "答错"}）· ${prompt.question}`;
}
