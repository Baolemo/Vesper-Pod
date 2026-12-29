export class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function api<T = any>(path: string, options: { method?: string; body?: any } = {}): Promise<T> {
  const res = await fetch(path, {
    method: options.method ?? "GET",
    credentials: "include",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok || (json && json.ok === false)) {
    const err = json?.error ?? { code: "REQUEST_FAILED", message: `请求失败（${res.status}）` };
    throw new ApiError(res.status, err.code, err.message);
  }
  return (json?.data ?? json) as T;
}

export const idem = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export interface Child {
  id: number;
  nickname: string;
  grade: number;
  avatar: string;
  dailyLimitMin: number;
  readAloud: boolean;
  ageBand?: "3-5" | "6-8" | "9-12";
  stars?: number;
  completed?: number;
}

export interface Island {
  key: string;
  name: string;
  scene: string;
  tagline: string;
  ability: string;
  color: string;
  icon: string;
  unlocked: boolean;
  completed: number;
  total: number;
  levels: LevelBrief[];
}
export interface LevelBrief {
  id: string;
  seq: number;
  title: string;
  summary: string;
  minutes: number;
  indicators: string[];
  state: string;
  stars: number;
}
export interface MapData {
  child: Child;
  stars: number;
  todayMinutes?: number;
  islands: Island[];
}

export interface Question {
  id: string;
  levelId: string;
  step: string;
  seq: number;
  type: string;
  difficulty: number;
  prompt: string;
  payload: any;
  version: number;
}
export interface StepData {
  key: string;
  label: string;
  question: Question;
  attempt: { correct: boolean; answer: any } | null;
}
export interface LevelData {
  level: { id: string; title: string; summary: string; minutes: number; seq: number; islandKey: string; indicators: string[] };
  island: { key: string; name: string; scene: string; color: string };
  steps: StepData[];
  progress: { stars: number; status: string };
  simulatorRule: string;
}

export interface ReportData {
  period: string;
  child: Child;
  stats: {
    levelsCompleted: number;
    levelsDelta: number;
    questions: number;
    firstAccuracy: number;
    correctFirst: number;
    minutes: number;
    retryCount: number;
    wrongTotal: number;
    wrongMastered: number;
    promptFollowups: number;
  };
  radar: { key: string; name: string; scene: string; ability: string; color: string; score: number; attempted: number; completed: number }[];
  coverage: { covered: number; total: number; items: { code: string; dimension: string; name: string; covered: boolean }[] };
  weakPoints: { knowledgePoint: string; name: string; wrongCount: number }[];
  daily: { day: string; label: string; minutes: number }[];
  badges: { code: string; name: string; description: string; earned_at: string }[];
  ageGuide: { band: "3-5" | "6-8" | "9-12"; name: string; age: string; session: string; advice: string };
  gameExploration: {
    completed: number;
    games: { gameId: string; runs: number; completed: number; bestStars: number; lastAt: string | null }[];
    latestInsight: string | null;
    whyCount?: number;
  };
  summary: string;
  aiProvider?: string;
}
