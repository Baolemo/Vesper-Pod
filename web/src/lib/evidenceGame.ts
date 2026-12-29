export type Verdict = "支持" | "矛盾" | "未知";

export interface ExhibitRecord {
  id: string;
  place: string;
  count: number;
  source: string;
}

export interface EvidenceCase {
  id: number;
  claim: { text: string; place: string; count: number };
  records: ExhibitRecord[];
  answer: Verdict;
  evidenceIds: string[];
  explain: string;
}

export const VERDICTS: Verdict[] = ["支持", "矛盾", "未知"];

export const CASES: EvidenceCase[] = [
  {
    id: 1,
    claim: { text: "东厅有 5 块月石", place: "东厅", count: 5 },
    records: [
      { id: "A", place: "东厅", count: 3, source: "观察记录" },
      { id: "B", place: "西厅", count: 2, source: "观察记录" },
    ],
    answer: "矛盾",
    evidenceIds: ["A"],
    explain: "东厅的记录写着 3 块，不是 5 块",
  },
  {
    id: 2,
    claim: { text: "西厅有 2 块月石", place: "西厅", count: 2 },
    records: [
      { id: "A", place: "东厅", count: 3, source: "观察记录" },
      { id: "B", place: "西厅", count: 2, source: "观察记录" },
    ],
    answer: "支持",
    evidenceIds: ["B"],
    explain: "西厅的记录正好是 2 块",
  },
  {
    id: 3,
    claim: { text: "北厅有 4 块月石", place: "北厅", count: 4 },
    records: [
      { id: "A", place: "东厅", count: 3, source: "观察记录" },
      { id: "B", place: "西厅", count: 2, source: "观察记录" },
      { id: "C", place: "全馆总数", count: 5, source: "门口告示" },
    ],
    answer: "未知",
    evidenceIds: [],
    explain: "全馆总数说的是整个展馆，不是北厅；没有北厅的记录，就不能判断",
  },
];

export function judgeClaim(c: EvidenceCase): { verdict: Verdict; evidenceIds: string[] } {
  const relevant = c.records.filter((r) => r.place === c.claim.place);
  if (relevant.length === 0) return { verdict: "未知", evidenceIds: [] };
  const support = relevant.filter((r) => r.count === c.claim.count);
  if (support.length > 0) return { verdict: "支持", evidenceIds: support.map((r) => r.id) };
  return { verdict: "矛盾", evidenceIds: relevant.map((r) => r.id) };
}

export interface CaseCheck {
  ok: boolean;
  verdictRight: boolean;
  evidenceRight: boolean;
  message: string;
}

export function checkCase(c: EvidenceCase, selectedIds: string[], chosen: Verdict): CaseCheck {
  const expected = judgeClaim(c);
  const verdictRight = chosen === expected.verdict;
  const selected = new Set(selectedIds);
  const need = new Set(expected.evidenceIds);
  const evidenceRight = selected.size === need.size && [...need].every((id) => selected.has(id));

  if (!verdictRight) {
    if (expected.verdict === "未知") {
      return { ok: false, verdictRight, evidenceRight, message: `没有任何记录提到${c.claim.place}。没有证据的时候，不能判它对，也不能判它错。` };
    }
    if (expected.verdict === "矛盾" && chosen === "支持") {
      const relevant = c.records.find((r) => r.place === c.claim.place);
      return { ok: false, verdictRight, evidenceRight, message: `再看看数量：${c.claim.place}记录是 ${relevant?.count} 块，小芽说的是 ${c.claim.count} 块。` };
    }
    return { ok: false, verdictRight, evidenceRight, message: "先找地点相同的记录，再看数字。" };
  }

  if (evidenceRight) {
    return { ok: true, verdictRight, evidenceRight, message: `破案！${c.explain}` };
  }

  const extra = selectedIds.find((id) => !need.has(id));
  if (extra) {
    const rec = c.records.find((r) => r.id === extra);
    return { ok: false, verdictRight, evidenceRight, message: `${rec?.place ?? "这条"}的记录说的是另一个展柜的事，不能当这条说法的证据。` };
  }
  return { ok: false, verdictRight, evidenceRight, message: "结论对了，还要把依据的那条记录圈出来。" };
}
