export interface InventorRule {
  when: string;
  then: string;
}

export interface InventorCase {
  id: string;
  item: string;
  input: string;
  expect: string;
}

export interface InventorTopic {
  id: string;
  title: string;
  goal: string;
  conditions: string[];
  actions: string[];
  defaultAction: string;
  maxRules: number;
  initialRules: InventorRule[];
  cases: InventorCase[];
}

export interface CaseResult {
  caseId: string;
  item: string;
  input: string;
  output: string;
  expect: string;
  fired: InventorRule | null;
  ok: boolean;
}

export const MAX_RULES = 3;

export const INVENTOR_TOPICS: InventorTopic[] = [
  {
    id: "sorting",
    title: "智能垃圾分类助手",
    goal: "让小机器人看见垃圾，就知道该放进哪个桶",
    conditions: ["是纸、塑料或玻璃", "是果皮或菜叶", "是电池或过期药品", "是用过的纸巾"],
    actions: ["放进可回收桶", "放进厨余桶", "放进有害垃圾桶", "放进其他垃圾桶"],
    defaultAction: "放进其他垃圾桶",
    maxRules: MAX_RULES,
    initialRules: [{ when: "是纸、塑料或玻璃", then: "放进厨余桶" }],
    cases: [
      { id: "s1", item: "作业本", input: "是纸、塑料或玻璃", expect: "放进可回收桶" },
      { id: "s2", item: "塑料瓶", input: "是纸、塑料或玻璃", expect: "放进可回收桶" },
      { id: "s3", item: "苹果核", input: "是果皮或菜叶", expect: "放进厨余桶" },
      { id: "s4", item: "废电池", input: "是电池或过期药品", expect: "放进有害垃圾桶" },
      { id: "s5", item: "用过的纸巾", input: "是用过的纸巾", expect: "放进其他垃圾桶" },
    ],
  },
  {
    id: "classroom",
    title: "教室智能小管家",
    goal: "让教室自己照顾大家：开灯、安静、擦黑板",
    conditions: ["天变暗了", "有人大声说话", "下课铃响了", "正在上课", "老师开始讲课"],
    actions: ["开灯", "提醒大家安静", "擦黑板", "关灯", "什么都不做"],
    defaultAction: "什么都不做",
    maxRules: MAX_RULES,
    initialRules: [{ when: "天变暗了", then: "擦黑板" }],
    cases: [
      { id: "k1", item: "下午五点，天变暗了", input: "天变暗了", expect: "开灯" },
      { id: "k2", item: "课间有人大声说话", input: "有人大声说话", expect: "提醒大家安静" },
      { id: "k3", item: "下课铃响了", input: "下课铃响了", expect: "擦黑板" },
      { id: "k4", item: "正在上课", input: "正在上课", expect: "什么都不做" },
      { id: "k5", item: "老师开始讲课", input: "老师开始讲课", expect: "什么都不做" },
    ],
  },
];

export function getTopic(id: string): InventorTopic {
  return INVENTOR_TOPICS.find((t) => t.id === id) ?? INVENTOR_TOPICS[0];
}

export function normalizeRules(input: unknown, topic: InventorTopic): InventorRule[] {
  if (!Array.isArray(input)) return topic.initialRules.map((r) => ({ ...r }));
  const out: InventorRule[] = [];
  for (const raw of input) {
    if (out.length >= topic.maxRules) break;
    const r = raw as Partial<InventorRule> | null;
    if (!r || typeof r !== "object") continue;
    const when = String(r.when ?? "");
    const then = String(r.then ?? "");
    if (!topic.conditions.includes(when) || !topic.actions.includes(then)) continue;
    out.push({ when, then });
  }
  return out;
}

export function addRule(rules: InventorRule[], topic: InventorTopic): InventorRule[] {
  if (rules.length >= topic.maxRules) return rules;
  return [...rules, { when: topic.conditions[0], then: topic.actions[0] }];
}

export function updateRule(rules: InventorRule[], index: number, patch: Partial<InventorRule>): InventorRule[] {
  return rules.map((r, i) => (i === index ? { ...r, ...patch } : r));
}

export function removeRule(rules: InventorRule[], index: number): InventorRule[] {
  return rules.filter((_, i) => i !== index);
}

export function runRules(rules: InventorRule[], topic: InventorTopic): CaseResult[] {
  return topic.cases.map((c) => {
    const fired = rules.find((r) => r.when === c.input) ?? null;
    const output = fired ? fired.then : topic.defaultAction;
    return { caseId: c.id, item: c.item, input: c.input, output, expect: c.expect, fired, ok: output === c.expect };
  });
}

export function scoreRules(rules: InventorRule[], topic: InventorTopic): { pass: number; total: number; allPass: boolean } {
  const results = runRules(rules, topic);
  const pass = results.filter((r) => r.ok).length;
  return { pass, total: results.length, allPass: pass === results.length && results.length > 0 };
}

export function suggestNext(rules: InventorRule[], topic: InventorTopic): string {
  const results = runRules(rules, topic);
  const failed = results.filter((r) => !r.ok);
  if (failed.length === 0) return "所有情况都走对了！可以保存你的小发明了。";
  const first = failed[0];
  const head = `还有 ${failed.length} 条情况没走对，先看「${first.item}」：它现在会被处理成「${first.output}」。`;
  if (rules.some((r) => r.when === first.input)) {
    return `${head}「${first.input}」已经有一条规则了，回头检查一下那条规则的动作是不是放错了。`;
  }
  if (rules.length >= topic.maxRules) {
    return `${head}规则最多只能写 ${topic.maxRules} 条，想一想能不能把两种情况合成一条。`;
  }
  return `${head}可以试着给「${first.input}」加一条新规则。`;
}
