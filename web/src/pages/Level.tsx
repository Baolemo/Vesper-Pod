import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, idem, type LevelData, type Question } from "../api";
import { useApp } from "../lib/store";
import { QuestionView } from "../components/Question";
import { ReadButton } from "../components/ReadButton";
import { ArrowIcon, CheckIcon, Mascot, StarIcon } from "../components/Icons";
import { bandFromGrade, levelHintFor, normalizeBand } from "../lib/ageBand";

interface Feedback {
  correct: boolean;
  detail: string;
  explanation: string;
  correctAnswer: any;
}

export function formatAnswer(q: Question, answer: any): string {
  if (answer === null || answer === undefined) return "—";
  switch (q.type) {
    case "single_choice":
      return String(answer);
    case "multi_select":
      return Array.isArray(answer) ? answer.join("、") : String(answer);
    case "matching":
      return Object.entries(answer).map(([k, v]) => `${k} → ${v}`).join("；");
    case "ordering":
      return Array.isArray(answer) ? answer.join(" → ") : String(answer);
    case "drag_classify":
      return Object.entries(answer).map(([k, v]) => `${k} → ${v}`).join("；");
    case "fill_blank":
      return Array.isArray(answer) ? answer.map((a, i) => `第 ${i + 1} 空：${a}`).join("，") : String(answer);
    case "hotspot":
      return Array.isArray(answer)
        ? answer.map((id) => (q.payload.spots ?? []).find((s: any) => s.id === id)?.label ?? id).join("、")
        : String(answer);
    case "prompt_builder":
      return Object.entries(answer).filter(([k]) => !k.startsWith("__")).map(([, v]) => v).join("、");
    case "canvas_draw":
      return `完成描画练习（至少 ${answer?.minStrokes ?? 1} 笔）即可`;
    case "sim_train":
      return `让小芽的准确率达到 ${answer?.minAccuracy ?? 80}% 以上`;
    default:
      return String(answer);
  }
}

export default function Level() {
  const { id } = useParams();
  const { currentChild, refresh, toast } = useApp();
  const navigate = useNavigate();
  const band = normalizeBand(currentChild?.ageBand) ?? bandFromGrade(currentChild?.grade ?? 3);
  const young = band === "3-5";
  const [data, setData] = useState<LevelData | null>(null);
  const [error, setError] = useState("");
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [submitting, setSubmitting] = useState(false);
  const [completion, setCompletion] = useState<{ stars: number; starTotal: number; newBadges: { name: string; description: string }[] } | null>(null);
  const [hint, setHint] = useState("");
  const [hintBusy, setHintBusy] = useState(false);
  const keysRef = useRef<Record<string, string>>({});
  const answersRef = useRef<Record<string, any>>({});
  const lastActivity = useRef<number>(Date.now());
  const pendingSeconds = useRef<number>(0);

  // 主动记录有效学习时长：每 15 秒检查一次，90 秒空闲不计入
  useEffect(() => {
    if (!currentChild || completion) return;
    const mark = () => {
      lastActivity.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current < 90000) {
        pendingSeconds.current += 15;
        if (pendingSeconds.current >= 30) {
          const seconds = pendingSeconds.current;
          pendingSeconds.current = 0;
          void api(`/api/children/${currentChild.id}/heartbeat`, { method: "POST", body: { seconds } }).catch(() => undefined);
        }
      }
    }, 15000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, mark));
      window.clearInterval(timer);
    };
  }, [currentChild, completion]);

  const load = useCallback(async () => {
    if (!currentChild || !id) return;
    setError("");
    try {
      const d = await api<LevelData>(`/api/levels/${id}?childId=${currentChild.id}`);
      setData(d);
      const firstOpen = d.steps.findIndex((s) => !s.attempt);
      setStepIdx(firstOpen === -1 ? 0 : firstOpen);
      const fb: Record<string, Feedback> = {};
      for (const s of d.steps) {
        if (s.attempt) {
          fb[s.question.id] = {
            correct: s.attempt.correct,
            detail: s.attempt.correct ? "已完成" : "之前没有答对，可以再试一次",
            explanation: "",
            correctAnswer: d.steps.find((x) => x.question.id === s.question.id)?.attempt?.answer,
          };
        }
      }
      setFeedback(fb);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "关卡加载失败");
    }
  }, [currentChild, id]);

  useEffect(() => {
    answersRef.current = {};
    setAnswers({});
    setFeedback({});
    void load();
  }, [load]);

  const step = data?.steps[stepIdx];
  const q = step?.question;

  const setAnswer = (v: any) => {
    if (!q) return;
    const current = answersRef.current[q.id];
    const value = typeof v === "function" ? v(current) : v;
    const next = { ...answersRef.current, [q.id]: value };
    answersRef.current = next;
    setAnswers(next);
  };

  const submit = async () => {
    if (!data || !q || !currentChild || submitting || !step) return;
    const value = answers[q.id];
    if (value === undefined || (Array.isArray(value) && value.length === 0) || (typeof value === "string" && value === "")) {
      if (q.type !== "canvas_draw" && q.type !== "sim_train") {
        toast("先完成这一题再提交吧");
        return;
      }
    }
    setSubmitting(true);
    const key = keysRef.current[q.id] ?? (keysRef.current[q.id] = idem());
    try {
      const res = await api<Feedback>("/api/levels/" + data.level.id + "/attempts", {
        method: "POST",
        body: { childId: currentChild.id, questionId: q.id, answer: value, idempotencyKey: key },
      });
      setFeedback((prev) => ({
        ...prev,
        [q.id]: { correct: res.correct, detail: res.detail, explanation: res.explanation, correctAnswer: res.correctAnswer },
      }));
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "提交失败，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  const allDone = useMemo(() => {
    if (!data) return false;
    return data.steps.every((s) => feedback[s.question.id]);
  }, [data, feedback]);

  const finish = async () => {
    if (!data || !currentChild) return;
    try {
      const res = await api<{ stars: number; starTotal: number; newBadges: { name: string; description: string }[] }>(`/api/levels/${data.level.id}/complete`, {
        method: "POST",
        body: { childId: currentChild.id },
      });
      setCompletion(res);
      await refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "完成失败，请稍后再试");
    }
  };

  const askHint = async () => {
    if (!currentChild || !q) return;
    setHintBusy(true);
    try {
      const res = await api<{ hint: string }>("/api/ai/hint", { method: "POST", body: { childId: currentChild.id, questionId: q.id } });
      setHint(res.hint);
    } catch {
      setHint("再读一遍题目，把关键词圈出来试试。");
    } finally {
      setHintBusy(false);
    }
  };

  if (error) return <div className="page"><div className="card error-card">{error} <Link className="btn btn-ghost btn-sm" to="/map">返回地图</Link></div></div>;
  if (!data || !step || !q) return <div className="page"><div className="card loading-card">正在打开关卡…</div></div>;

  if (completion) {
    return (
      <div className="page">
        <div className="card result-card">
          <Mascot size={140} />
          <h1>关卡完成！</h1>
          <div className="result-stars">
            {[1, 2, 3].map((n) => (
              <StarIcon key={n} size={40} empty={n > completion.stars} />
            ))}
          </div>
          <p className="result-line">本次获得 {completion.stars} 颗星星 · 累计 {completion.starTotal} 星火</p>
          <p className="muted small">星星规则：完成关卡 1 星，预测正确 +1 星，解释完整 +1 星。</p>
          {completion.newBadges.length > 0 && (
            <div className="new-badges">
              <b>获得新徽章</b>
              {completion.newBadges.map((b) => (
                <span key={b.name} className="pill gold">{b.name} · {b.description}</span>
              ))}
            </div>
          )}
          <div className="result-actions">
            <Link className="btn btn-gold" to="/map">返回探险地图</Link>
            <Link className="btn btn-ghost" to="/report">看看成长报告</Link>
            <button className="btn btn-ghost" type="button" onClick={() => { setCompletion(null); setFeedback({}); setAnswers({}); setStepIdx(0); void load(); }}>
              再练一次
            </button>
          </div>
        </div>
      </div>
    );
  }

  const fb = feedback[q.id];
  const isLast = stepIdx === data.steps.length - 1;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="crumb"><b>{data.island.name} · {data.island.scene}</b> / 第 {data.level.seq} 关</p>
          <h1>{data.level.title}</h1>
        </div>
        <div className="head-chips">
          <span className="pill">{data.island.name}</span>
          <span className="pill mint">约 {data.level.minutes} 分钟</span>
        </div>
      </div>

      <div className="work-layout">
        <div className="card stage-card level-card">
          <div className="stepper">
            {data.steps.map((s, i) => {
              const done = Boolean(feedback[s.question.id]);
              return (
                <button
                  key={s.key}
                  type="button"
                  className={`step ${i === stepIdx ? "on" : done ? "done" : ""}`}
                  onClick={() => setStepIdx(i)}
                >
                  <b>{String(i + 1).padStart(2, "0")}</b> {s.label}
                </button>
              );
            })}
          </div>

          <div className="question-head">
            <span className="pill lav">{step.label}</span>
            <span className="muted small">第 {stepIdx + 1} / {data.steps.length} 步</span>
          </div>
          {young ? (
            <div className="level-young-hint" role="note">
              <b>小芽说</b>
              <span>{levelHintFor(band, data.island.key)}</span>
            </div>
          ) : null}
          <div className="prompt-row">
            <h2 className={`question-prompt ${young ? "prompt-big" : ""}`}>{q.prompt}</h2>
            <ReadButton text={q.prompt} enabled={currentChild?.readAloud ?? true} label="🔊 朗读题目" />
          </div>

          <QuestionView question={q} value={answers[q.id] ?? (q.type === "ordering" || q.type === "multi_select" || q.type === "hotspot" ? undefined : q.type === "sim_train" ? undefined : undefined)} onChange={setAnswer} disabled={submitting || Boolean(fb?.correct)} />

          {!fb?.correct && (
            <div className="submit-row">
              <button className="btn btn-gold" type="button" disabled={submitting} onClick={submit}>
                {submitting ? "检查中…" : fb ? "再试一次" : "提交答案"}
              </button>
              <button className="btn btn-ghost btn-sm" type="button" disabled={hintBusy} onClick={askHint}>
                {hintBusy ? "想一想…" : "给我一点提示"}
              </button>
              {hint && <span className="hint-inline">💡 {hint}</span>}
            </div>
          )}

          {fb && (
            <div className={`feedback-box ${fb.correct ? "ok" : "miss"}`} role="status">
              <b>{fb.correct ? "答对了！" : "再想想看"}</b>
              <p>{fb.correct ? fb.explanation || "很棒，继续下一步吧。" : fb.explanation}</p>
              {!fb.correct && fb.correctAnswer !== undefined && (
                <p className="correct-answer">参考答案：{formatAnswer(q, fb.correctAnswer)}</p>
              )}
            </div>
          )}

          <div className="level-nav">
            <button className="btn btn-ghost btn-sm" type="button" disabled={stepIdx === 0} onClick={() => setStepIdx(stepIdx - 1)}>
              ← 上一步
            </button>
            {!isLast ? (
              <button className="btn btn-purple" type="button" onClick={() => setStepIdx(stepIdx + 1)}>
                下一步 <ArrowIcon size={16} />
              </button>
            ) : !allDone ? (
              <button className="btn btn-ghost" type="button" disabled onClick={() => undefined}>
                先完成四个步骤
              </button>
            ) : (
              <button className="btn btn-gold" type="button" onClick={finish}>
                完成关卡，领取星星
              </button>
            )}
          </div>
        </div>

        <aside className="card side-panel">
          <div className="side-mascot">
            <Mascot size={96} mood="think" />
            <div className="lab-bubble">
              <b>小芽陪着你</b>
              <span>先观察，再预测，然后动手试一试，最后说说你的发现。</span>
            </div>
          </div>
          <div className="divider" />
          <h3 className="side-h">本关四个步骤</h3>
          <ol className="side-steps">
            {data.steps.map((s, i) => (
              <li key={s.key} className={feedback[s.question.id] ? "done" : i === stepIdx ? "now" : ""}>
                <span>{feedback[s.question.id] ? <CheckIcon size={11} /> : i + 1}</span>
                <div>
                  <b>{s.label}</b>
                  <em>{s.key === "observe" ? "看清楚题目和线索" : s.key === "predict" ? "先猜一猜，等会儿验证" : s.key === "try" ? "动手操作，做错可以重来" : "说出你的理由和发现"}</em>
                </div>
              </li>
            ))}
          </ol>
          <div className="note-box">
            <b>小提示</b>做错了没关系，可以再试一次。重试不会重复给星星，但会帮你真正学会。
          </div>
          <Link className="btn btn-ghost btn-sm side-back" to="/map">先回地图看看</Link>
        </aside>
      </div>
    </div>
  );
}
