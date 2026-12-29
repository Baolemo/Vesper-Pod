import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { useApp } from "../lib/store";
import { QuestionView } from "../components/Question";
import { CheckIcon, Spark } from "../components/Icons";

interface WrongItem {
  id: number;
  questionId: string;
  prompt: string;
  type: string;
  payload: any;
  levelId: string;
  levelTitle: string;
  islandKey: string;
  islandName: string;
  explanation: string;
  wrongCount: number;
  retryCount: number;
  streak: number;
  mastered: boolean;
  updatedAt: string;
}

const ISLANDS = [
  ["", "全部"],
  ["know", "认识岛"],
  ["data", "数据岛"],
  ["train", "训练岛"],
  ["talk", "对话岛"],
  ["detect", "辨别岛"],
  ["create", "创造岛"],
];

export default function Wrong() {
  const { currentChild, toast } = useApp();
  const [items, setItems] = useState<WrongItem[]>([]);
  const [island, setIsland] = useState("");
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [results, setResults] = useState<Record<number, { correct: boolean; detail: string; explanation: string; mastered: boolean }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!currentChild) return;
    setLoading(true);
    setError("");
    try {
      const q = island ? `?island=${island}` : "";
      setItems(await api<WrongItem[]>(`/api/children/${currentChild.id}/wrong-questions${q}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "错题本加载失败");
    } finally {
      setLoading(false);
    }
  }, [currentChild, island]);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (item: WrongItem) => {
    const value = answers[item.id];
    if (value === undefined || (Array.isArray(value) && value.length === 0) || (typeof value === "string" && value === "")) {
      toast("先作答再提交哦");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ correct: boolean; detail: string; explanation: string; mastered: boolean; streak: number; newBadges: { name: string }[] }>(`/api/wrong-questions/${item.id}/retry`, {
        method: "POST",
        body: { answer: value },
      });
      setResults((prev) => ({ ...prev, [item.id]: res }));
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, streak: res.streak ?? x.streak, mastered: res.mastered, retryCount: x.retryCount + 1 } : x)));
      if (res.mastered) {
        toast("连续 2 次复练正确，这道题已标记为「已掌握」");
      } else if (res.correct) {
        toast("答对了！再连续答对 1 次就能标记掌握");
      }
      if (res.newBadges?.length) toast(`获得新徽章：${res.newBadges.map((b) => b.name).join("、")}`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "提交失败");
    } finally {
      setBusy(false);
    }
  };

  if (!currentChild) return null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="crumb"><b>错题本</b> / {currentChild.nickname}</p>
          <h1>错题不可怕，改过来就是本领</h1>
        </div>
        <div className="head-chips">
          <span className="pill mint">已掌握 {items.filter((i) => i.mastered).length}</span>
          <span className="pill gold">待复习 {items.filter((i) => !i.mastered).length}</span>
        </div>
      </div>

      <div className="tabs-row" role="tablist" aria-label="按岛筛选">
        {ISLANDS.map(([key, label]) => (
          <button key={key} type="button" className={`tab-chip ${island === key ? "on" : ""}`} onClick={() => setIsland(key)}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card loading-card">正在整理错题…</div>
      ) : error ? (
        <div className="card error-card">{error}</div>
      ) : items.length === 0 ? (
        <div className="card empty-card">
          <Spark size={28} color="#B7A8F5" />
          <h2>{island ? "这座岛还没有错题" : "错题本还是空的"}</h2>
          <p className="muted">去探险地图挑战一下吧，答错的题目会自动收集到这里。</p>
          <Link className="btn btn-gold" to="/map">去探险地图</Link>
        </div>
      ) : (
        <div className="wrong-list">
          {items.map((item) => {
            const open = openId === item.id;
            const result = results[item.id];
            const question = { id: item.questionId, levelId: item.levelId, step: "retry", seq: 0, type: item.type, difficulty: 1, prompt: item.prompt, payload: item.payload, version: 1 };
            return (
              <div key={item.id} className={`card wrong-item ${item.mastered ? "mastered" : ""}`}>
                <div className="wrong-head">
                  <div>
                    <span className="pill plain">{item.islandName} · {item.levelTitle}</span>
                    <span className="pill rose">错 {item.wrongCount} 次</span>
                    {item.mastered ? <span className="pill mint"><CheckIcon size={11} color="#237E72" /> 已掌握</span> : <span className="pill gold">已连续答对 {item.streak} / 2</span>}
                  </div>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpenId(open ? null : item.id)} aria-expanded={open}>
                    {open ? "收起" : "查看解析 / 复练"}
                  </button>
                </div>
                <p className="wrong-prompt">{item.prompt}</p>
                {open && (
                  <div className="wrong-body">
                    <div className="note-box">
                      <b>解析</b>
                      {item.explanation || "再读一遍题目，找找关键词。"}
                    </div>
                    {!item.mastered || !result?.correct ? (
                      <div className="wrong-retry">
                        <b className="small-title">复练一下：连续 2 次答对就会标记为已掌握</b>
                        <QuestionView question={question as any} value={answers[item.id]} onChange={(v) => setAnswers((prev) => ({ ...prev, [item.id]: v }))} disabled={busy || Boolean(result?.correct)} />
                        {!result?.correct && (
                          <button className="btn btn-gold" type="button" disabled={busy} onClick={() => retry(item)}>
                            {busy ? "检查中…" : "提交复练答案"}
                          </button>
                        )}
                        {result && (
                          <div className={`feedback-box ${result.correct ? "ok" : "miss"}`}>
                            <b>{result.correct ? "复练答对了！" : "还不对，再想一想"}</b>
                            <p>{result.explanation}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="mastered-line"><CheckIcon color="#237E72" /> 这道题你已经连续 2 次复练正确，掌握啦！</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
