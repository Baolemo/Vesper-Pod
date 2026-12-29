// 学习引擎：确定性评分、规则模拟、计时与奖励规则
export type QuestionType =
  | "single_choice"
  | "multi_select"
  | "matching"
  | "ordering"
  | "drag_classify"
  | "fill_blank"
  | "hotspot"
  | "prompt_builder"
  | "canvas_draw"
  | "sim_train";

export interface QuestionLike {
  id: string;
  type: QuestionType;
  payload: Record<string, any>;
  answer: any;
  explanation?: string;
  step?: string;
}

export interface GradeResult {
  correct: boolean;
  normalized: any;
  detail: string;
}

const norm = (s: unknown): string => String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
const setEq = (a: string[], b: string[]): boolean => {
  const sa = new Set(a.map(norm));
  const sb = new Set(b.map(norm));
  if (sa.size !== sb.size) return false;
  for (const x of sa) if (!sb.has(x)) return false;
  return true;
};

/** 训练岛确定性规则表 table_v1 —— 样本数 → 准确率 */
export function computeAccuracy(catCount: number, dogCount: number): number {
  const c = Math.max(0, Math.floor(catCount));
  const d = Math.max(0, Math.floor(dogCount));
  if (c === 0 && d === 0) return 0;
  if (c === 0 || d === 0) return Math.min(70, 30 + Math.max(c, d) * 3);
  return Math.min(96, 40 + Math.min(c, d) * 10 + (c + d));
}

export interface SimTestResult {
  name: string;
  predicted: string;
  correct: boolean;
}

/** 训练岛模拟考试：前两题 60% 线，第三题 80% 线（规则表 v1） */
export function simulateClassifier(catCount: number, dogCount: number, tests = 3): { accuracy: number; results: SimTestResult[] } {
  const accuracy = computeAccuracy(catCount, dogCount);
  const truth = ["猫", "狗", "猫"].slice(0, tests);
  const results = truth.map((t, i) => {
    const threshold = i < 2 ? 60 : 80;
    const ok = accuracy >= threshold;
    const predicted = ok ? t : t === "猫" ? "狗" : "猫";
    return { name: `新${t}${i + 1}号`, predicted, correct: predicted === t };
  });
  return { accuracy, results };
}

export function gradeQuestion(q: QuestionLike, raw: any): GradeResult {
  const a = q.answer;
  switch (q.type) {
    case "single_choice": {
      const got = norm(raw);
      const ok = got === norm(a);
      return { correct: ok, normalized: raw, detail: ok ? "回答正确" : "回答不正确" };
    }
    case "multi_select": {
      const list = Array.isArray(raw) ? raw : [];
      const ok = setEq(list, a as string[]);
      return { correct: ok, normalized: list, detail: ok ? "全部选对" : "选项不完全正确" };
    }
    case "matching": {
      const map = raw && typeof raw === "object" ? raw : {};
      const keys = Object.keys(a);
      const ok = keys.every((k) => norm(map[k]) === norm(a[k])) && Object.keys(map).length === keys.length;
      return { correct: ok, normalized: map, detail: ok ? "配对全部正确" : "配对还有错误" };
    }
    case "ordering": {
      const list = Array.isArray(raw) ? raw : [];
      const ok = list.length === (a as string[]).length && list.every((x, i) => norm(x) === norm(a[i]));
      return { correct: ok, normalized: list, detail: ok ? "顺序排对了" : "顺序还不对" };
    }
    case "drag_classify": {
      const map = raw && typeof raw === "object" ? raw : {};
      const keys = Object.keys(a);
      const ok = keys.every((k) => norm(map[k]) === norm(a[k]));
      return { correct: ok, normalized: map, detail: ok ? "分类全部正确" : "分类还有错误" };
    }
    case "fill_blank": {
      const list = Array.isArray(raw) ? raw : [];
      const ok = list.length === (a as string[]).length && list.every((x, i) => norm(x) === norm(a[i]));
      return { correct: ok, normalized: list, detail: ok ? "填空全部正确" : "填空还不对" };
    }
    case "hotspot": {
      const list = Array.isArray(raw) ? raw : [];
      const ok = setEq(list, a as string[]);
      return { correct: ok, normalized: list, detail: ok ? "破绽全部找到" : "还没找齐线索" };
    }
    case "prompt_builder": {
      const map = raw && typeof raw === "object" ? raw : {};
      const slots: any[] = q.payload?.slots ?? [];
      const ok = slots.length > 0 && slots.every((s: any) => (a[s.key] ?? []).some((x: string) => norm(x) === norm(map[s.key])));
      return { correct: ok, normalized: map, detail: ok ? "提示词说清楚了" : "提示词还不够清楚" };
    }
    case "canvas_draw": {
      const strokes = Number(raw?.strokes ?? 0);
      const min = Number(a?.minStrokes ?? 1);
      const ok = strokes >= min;
      return { correct: ok, normalized: { strokes }, detail: ok ? "完成了练习" : "再多画几笔吧" };
    }
    case "sim_train": {
      const achieved = Number(raw?.achieved ?? raw?.accuracy ?? 0);
      const min = Number(a?.minAccuracy ?? 80);
      const ok = achieved >= min;
      return { correct: ok, normalized: { achieved }, detail: ok ? `达到目标（${achieved}%）` : `还没达到目标（${achieved}%）` };
    }
    default:
      return { correct: false, normalized: raw, detail: "未支持的题型" };
  }
}

/** 星星规则：完成 1 星；预测正确 +1；解释正确 +1 */
export function starsFor(predictCorrect: boolean, explainCorrect: boolean): number {
  return 1 + (predictCorrect ? 1 : 0) + (explainCorrect ? 1 : 0);
}

/** 有效学习时长：客户端上报有效秒数，空闲（90 秒无操作）由客户端截断，服务端限制单次上限 */
export function clampHeartbeat(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.min(120, Math.round(seconds));
}

export const IDLE_LIMIT_SECONDS = 90;
