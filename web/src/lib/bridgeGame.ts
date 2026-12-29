export type Material = "wood" | "stone";

export interface BridgePrompt {
  length: number;
  material: Material;
  supports: number;
}

export interface MaterialInfo {
  name: string;
  costPerCell: number;
  freeSpan: number;
  spanPerSupport: number;
}

export const MATERIALS: Record<Material, MaterialInfo> = {
  wood: { name: "木板", costPerCell: 1, freeSpan: 2, spanPerSupport: 2 },
  stone: { name: "石板", costPerCell: 2, freeSpan: 3, spanPerSupport: 3 },
};

export interface BridgeLevel {
  river: number;
  budget: number;
}

export const LEVELS: BridgeLevel[] = [
  { river: 6, budget: 10 },
  { river: 7, budget: 10 },
  { river: 8, budget: 12 },
];

export const LENGTH_OPTIONS = [4, 5, 6, 7, 8];
export const SUPPORT_OPTIONS = [0, 1, 2, 3, 4];
export const MATERIAL_OPTIONS: Material[] = ["wood", "stone"];

export type BridgeReason = "short" | "collapse" | "overBudget" | "pass";

export interface BridgeCheck {
  ok: boolean;
  reason: BridgeReason;
  cost: number;
  need: number;
  shortBy?: number;
  over?: number;
}

export function bridgeCost(p: BridgePrompt): number {
  return p.length * MATERIALS[p.material].costPerCell + p.supports;
}

export function bridgeNeed(p: BridgePrompt): number {
  const m = MATERIALS[p.material];
  return Math.max(0, Math.ceil((p.length - m.freeSpan) / m.spanPerSupport));
}

export function checkBridge(p: BridgePrompt, lv: BridgeLevel): BridgeCheck {
  const m = MATERIALS[p.material];
  const cost = p.length * m.costPerCell + p.supports;
  const need = bridgeNeed(p);
  if (p.length < lv.river) return { ok: false, reason: "short", shortBy: lv.river - p.length, cost, need };
  if (p.supports < need) return { ok: false, reason: "collapse", need, cost };
  if (cost > lv.budget) return { ok: false, reason: "overBudget", cost, over: cost - lv.budget, need };
  return { ok: true, reason: "pass", cost, need };
}

export function buildBridgeSentence(p: BridgePrompt): string {
  return `造一座 ${p.length} 格长的${MATERIALS[p.material].name}桥，加 ${p.supports} 个支撑。`;
}

export function bridgeFeedback(p: BridgePrompt, lv: BridgeLevel): string {
  const res = checkBridge(p, lv);
  const m = MATERIALS[p.material];
  if (res.reason === "short") {
    return `河道有 ${lv.river} 格宽，你只让小芽铺了 ${p.length} 格，桥还差 ${res.shortBy} 格才到对岸。`;
  }
  if (res.reason === "collapse") {
    return `小芽按你说的造了 ${p.length} 格桥、${p.supports} 个支撑。可它走到中间，桥就往下弯了——${m.name}每 ${m.freeSpan} 格就要 1 个支撑，${p.length} 格至少需要 ${res.need} 个。`;
  }
  if (res.reason === "overBudget") {
    return `桥能跨过去，也站得稳，可是花了 ${res.cost}，预算只有 ${lv.budget}，超了 ${res.over}。`;
  }
  return `成功！小芽稳稳走到了对岸。花费 ${res.cost} / ${lv.budget}。你这次说清了：${p.length} 格 · ${m.name} · ${p.supports} 个支撑。`;
}
