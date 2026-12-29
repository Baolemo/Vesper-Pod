export type ShapeKind = "circle" | "triangle";
export type ToyColor = "coral" | "blue";
export type Feature = "shape" | "color";
export type Toy = { id: string; shape: ShapeKind; color: ToyColor };

export const trainingToys: Toy[] = [
  { id: "c1", shape: "circle", color: "coral" },
  { id: "c2", shape: "circle", color: "blue" },
  { id: "t1", shape: "triangle", color: "coral" },
  { id: "t2", shape: "triangle", color: "blue" },
];

export const testToys: Toy[] = [
  { id: "test-t", shape: "triangle", color: "blue" },
  { id: "test-c", shape: "circle", color: "coral" },
  { id: "test-t2", shape: "triangle", color: "coral" },
];

// 简化分类器只比较选定特征。没有匹配样本时暂不猜测。
export function classifyToy(toy: Toy, examples: Toy[], feature: Feature = "shape"): ShapeKind | ToyColor | null {
  const match = examples.find((sample) => sample[feature] === toy[feature]);
  return match?.[feature] ?? null;
}

export function featureLabel(value: ShapeKind | ToyColor | null): string {
  return value === "circle" ? "圆形" : value === "triangle" ? "三角形" : value === "coral" ? "珊瑚色" : value === "blue" ? "蓝色" : "还不会猜";
}

export type PromptScene = "garden" | "moon";
export function buildScenePrompt(scene: PromptScene, count: number): string {
  return `画一幅${scene === "garden" ? "花园" : "月球"}的图画，画上 ${count} ${scene === "garden" ? "朵花" : "颗星星"}。`;
}
