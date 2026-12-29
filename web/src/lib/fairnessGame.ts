export type OptionId = "blue" | "orange" | "balanced";
export type ExplanationId = "A" | "B" | "C";

export interface Outcome {
  blue: number;
  orange: number;
  samples: [number, number];
  note: string;
}

export const BASE_SAMPLES: [number, number] = [30, 10];

export const INITIAL: Outcome = { blue: 9, orange: 5, samples: [30, 10], note: "" };

export const OUTCOMES: Record<OptionId, Outcome> = {
  blue: { blue: 9, orange: 4, samples: [36, 10], note: "蓝色组更稳了，橙色组却更差了：只给已经很多的那组加样本，另一组会被忽视。" },
  orange: { blue: 9, orange: 7, samples: [30, 16], note: "差距缩小了一些，但两组的样本数量还是差很多。" },
  balanced: { blue: 9, orange: 9, samples: [36, 16], note: "两组的样本数量接近了，正确率也接近了。" },
};

export const OPTION_META: Record<OptionId, { title: string; subtitle: string }> = {
  blue: { title: "补蓝色样本", subtitle: "蓝色 +6" },
  orange: { title: "补橙色样本", subtitle: "橙色 +6" },
  balanced: { title: "均衡补充", subtitle: "两组各 +6" },
};

export const OPTION_IDS: OptionId[] = ["blue", "orange", "balanced"];

export const EXPLANATIONS: { id: ExplanationId; text: string }[] = [
  { id: "A", text: "橙色组机器人学得慢" },
  { id: "B", text: "训练时蓝色组样本是橙色组的 3 倍，小芽见橙色见得太少" },
  { id: "C", text: "测试题出得太难" },
];

export const EXPLANATION_FEEDBACK: Record<ExplanationId, string> = {
  A: "机器人不会因为颜色学得慢，是它见过的橙色样本太少了。",
  B: "说得对！训练时蓝色组样本是橙色组的 3 倍，小芽见橙色见得太少。",
  C: "两组做的是同一套题，问题出在学的时候。",
};

export function gap(o: Outcome): number {
  return Math.abs(o.blue - o.orange);
}

export function gapPercent(o: Outcome): number {
  return gap(o) * 10;
}

export function isFair(o: Outcome): boolean {
  return gapPercent(o) <= 5;
}

export interface Evaluation {
  outcome: Outcome;
  gapPercent: number;
  solved: boolean;
  feedback: string;
}

export function evaluate(optionId: OptionId, explanationId: ExplanationId | null): Evaluation {
  const outcome = OUTCOMES[optionId];
  const percent = gapPercent(outcome);
  const fair = isFair(outcome);
  const solved = fair && explanationId === "B";
  let feedback = "";
  if (explanationId === "B") {
    feedback = fair ? EXPLANATION_FEEDBACK.B : `解释找对了，可是正确率差距还有 ${percent} 个百分点。再换一个补充样本的方案试试。`;
  } else if (explanationId) {
    feedback = EXPLANATION_FEEDBACK[explanationId];
  }
  return { outcome, gapPercent: percent, solved, feedback };
}
