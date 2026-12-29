import { useEffect, useState } from "react";
import { ChallengeFrame, ChallengeWhy, DiscoveryCard, DockCard, FeedbackBox, TaskAside } from "../challengeKit";
import { useAgeBand } from "../../lib/useAgeBand";
import { hintFor } from "../../lib/ageBand";
import { useChallengeRun } from "../challengeRun";
import { CASES, VERDICTS, checkCase, type Verdict } from "../../lib/evidenceGame";

const ROTATIONS = ["-4deg", "3deg", "-2deg", "2deg"];
const SPINES = ["#5ec9b5", "#ebac61", "#ebac61", "#5ec9b5"];

export default function EvidenceChallenge() {
  const run = useChallengeRun("evidence");
  const { band } = useAgeBand();
  const level = run.level;
  const c = CASES[level];
  const [selected, setSelected] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Verdict | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "fail"; text: string } | null>(null);
  const [hint, setHint] = useState("");
  const [showDiscovery, setShowDiscovery] = useState(false);

  useEffect(() => {
    setSelected([]);
    setChosen(null);
    setFeedback(null);
    setHint("");
    setShowDiscovery(false);
  }, [level]);

  const solvedThisRound = feedback?.tone === "ok";
  const selectedCount = selected.reduce((sum, id) => {
    const r = c.records.find((x) => x.id === id);
    return sum + (r?.count ?? 0);
  }, 0);
  const anySelected = selected.length > 0;

  const toggle = (id: string) => {
    if (solvedThisRound) return;
    setFeedback(null);
    setHint("");
    setSelected((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
  };

  const submit = () => {
    if (solvedThisRound) {
      if (level < 2) {
        run.setLevel(level + 1);
      } else {
        setShowDiscovery(true);
      }
      return;
    }
    if (!chosen) {
      setHint("先在下面选一个判断：支持、矛盾，还是未知？");
      return;
    }
    setHint("");
    const res = checkCase(c, selected, chosen);
    setFeedback({ tone: res.ok ? "ok" : "fail", text: res.message });
    if (res.ok) run.markSolved(level, 3, 100);
  };

  const actionLabel = solvedThisRound ? (level < 2 ? "下一案 →" : showDiscovery ? "已完成 ✓" : "收下徽章 ✨") : "提交判断 →";

  return (
    <ChallengeFrame
      gameId="evidence"
      level={level}
      band={band}
      onLevel={run.setLevel}
      solvedFlags={run.solvedFlags}
      aside={
        <TaskAside
          mission={`小芽说：「${c.claim.text}」。先圈出能当证据的记录，再判断这句话是「支持」「矛盾」还是「未知」。`}
          readText={`小芽说：${c.claim.text}。请先圈出能当证据的记录，再判断这句话是支持、矛盾，还是未知。`}
          steps={["读一读小芽的说法，找地点相同的记录", "点记录卡，把它圈成证据", "选一个判断，再点「提交判断」"]}
          metric={`已破案 ${run.solvedFlags.filter(Boolean).length} / 3`}
          tip={hintFor(band, "evidence")}
        band={band}
          extra={
            <>
              {hint ? <FeedbackBox tone="hint">{hint}</FeedbackBox> : null}
              {feedback ? <FeedbackBox tone={feedback.tone}>{feedback.text}</FeedbackBox> : null}
              {run.allSolved && (showDiscovery || level === 2) ? <DiscoveryCard gameId="evidence" /> : null}
              {<ChallengeWhy gameId="evidence" level={level} show={run.isSolved(level)} />}
            </>
          }
          actionLabel={actionLabel}
          onAction={submit}
          actionDisabled={solvedThisRound && level === 2 && showDiscovery}
        />
      }
    >
      <div className="ch-boardwrap">
        <div className={`ch-board ch-board-evidence ${feedback?.tone === "ok" ? "solved" : ""}`}>
          <span className="ch-ev-pill">证据桌</span>
          <div className="ch-ev-claim">
            <small>小芽的说法</small>
            <b>{c.claim.text}</b>
          </div>
          <div className="ch-ev-records">
            {c.records.map((r, i) => {
              const on = selected.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`ch-ev-card ${on ? "on" : ""}`}
                  aria-pressed={on}
                  style={{ transform: `rotate(${ROTATIONS[i] ?? "0deg"})`, borderLeftColor: SPINES[i] ?? "#5ec9b5" }}
                  onClick={() => toggle(r.id)}
                >
                  <small>展品记录 {r.id}</small>
                  <b>{r.count} 块月石</b>
                  <span>展柜位置：{r.place}</span>
                  <span>来源：{r.source}</span>
                  {on ? <em className="ch-ev-stamp" aria-hidden="true">🔍 已圈</em> : null}
                </button>
              );
            })}
          </div>
          <div className="ch-ev-mag" aria-hidden="true">
            <div className="ch-ev-lens">
              <b>{anySelected ? selectedCount : "?"}</b>
              <small>块月石</small>
            </div>
            <div className="ch-ev-handle" />
          </div>
          <span className={`ch-ev-status ${solvedThisRound ? "ok" : anySelected ? "on" : ""}`}>
            {solvedThisRound ? "破案 ✓" : anySelected ? "证据已标记" : "证据还没圈"}
          </span>
        </div>
      </div>
      <div className="ch-dock">
        {VERDICTS.map((v, i) => (
          <DockCard
            key={v}
            n={i + 1}
            title={v}
            subtitle={v === "支持" ? "记录与说法一致" : v === "矛盾" ? "记录与说法冲突" : "记录无法判断"}
            active={chosen === v}
            disabled={solvedThisRound}
            onClick={() => {
              if (solvedThisRound) return;
              setChosen(v);
              setFeedback(null);
              setHint("");
            }}
          />
        ))}
      </div>
    </ChallengeFrame>
  );
}
