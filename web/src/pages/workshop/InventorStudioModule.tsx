import { useMemo, useState } from "react";
import { ApiError } from "../../api";
import {
  INVENTOR_TOPICS,
  addRule,
  getTopic,
  normalizeRules,
  removeRule,
  runRules,
  scoreRules,
  suggestNext,
  updateRule,
  type InventorRule,
} from "../../lib/inventorStudio";
import { fetchWorkshopProject, revisionTime, saveWorkshopProject, type OpenedProject, type WorkshopRevision } from "./workshopApi";

interface Props {
  childId: number;
  project: OpenedProject | null;
  defaultTitle: string;
  onSaved: (id: number) => void;
  toast: (msg: string) => void;
}

const DECLARATION = "规则是我自己拼出来的，测试结果由本地规则引擎算出，没有用真实模型训练。";

function startingTopic(project: OpenedProject | null): string {
  const id = project?.data?.topicId;
  return typeof id === "string" && INVENTOR_TOPICS.some((t) => t.id === id) ? id : INVENTOR_TOPICS[0].id;
}

export default function InventorStudioModule({ childId, project, defaultTitle, onSaved, toast }: Props) {
  const [topicId, setTopicId] = useState<string>(() => startingTopic(project));
  const topic = getTopic(topicId);
  const [rules, setRules] = useState<InventorRule[]>(() => {
    if (!project) return topic.initialRules.map((r) => ({ ...r }));
    return normalizeRules(project.data?.rules, topic);
  });
  const [tested, setTested] = useState(Boolean(project));
  const [title, setTitle] = useState(project?.title ?? defaultTitle);
  const [reason, setReason] = useState("");
  const [projectId, setProjectId] = useState<number | null>(project?.id ?? null);
  const [revisions, setRevisions] = useState<WorkshopRevision[]>(project?.revisions ?? []);
  const [busy, setBusy] = useState(false);

  const results = useMemo(() => (tested ? runRules(rules, topic) : null), [tested, rules, topic]);
  const score = useMemo(() => scoreRules(rules, topic), [rules, topic]);
  const allPass = score.allPass;

  const switchTopic = (id: string) => {
    if (id === topicId && !projectId) return;
    const t = getTopic(id);
    setTopicId(id);
    setRules(t.initialRules.map((r) => ({ ...r })));
    setTested(false);
    setProjectId(null);
    setRevisions([]);
    setTitle(`我的${t.title}`);
    setReason("");
    toast(`换成了「${t.title}」，先测试一下初始规则哪里没走对`);
  };

  const patch = (i: number, p: Partial<InventorRule>) => setRules((rs) => updateRule(rs, i, p));

  const test = () => {
    setTested(true);
    const res = runRules(rules, topic);
    const pass = res.filter((r) => r.ok).length;
    toast(pass === res.length ? `全部 ${res.length} 条都走对了` : `${res.length - pass} 条情况没走对，看看小芽的建议`);
  };

  const save = async () => {
    if (!allPass) {
      toast("先让所有测试都变成 ✓，再保存你的小发明");
      return;
    }
    setBusy(true);
    try {
      const res = await saveWorkshopProject({
        childId,
        projectId,
        template: "inventor",
        title: title.trim() || defaultTitle,
        data: { topicId, rules },
        reason: reason.trim() || "我改好了规则",
        declaration: DECLARATION,
      });
      setProjectId(res.id);
      setReason("");
      const fresh = await fetchWorkshopProject(res.id);
      setRevisions(fresh.revisions);
      onSaved(res.id);
      toast(`已保存为第 ${res.revision} 版`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "保存失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ws-module">
      <div className="card ws-stage">
        <div className="ws-head">
          <div>
            <h2>AI 发明家工作室</h2>
            <p>{topic.goal}</p>
          </div>
          <span className="ws-sim"><i />本地规则引擎 · 不是真实 AI 训练</span>
        </div>

        <div className="ws-option-row">
          <span className="ws-option-name">选题</span>
          <div className="ws-chips">
            {INVENTOR_TOPICS.map((t) => (
              <button key={t.id} type="button" className={`ws-chip ${topicId === t.id ? "on" : ""}`} onClick={() => switchTopic(t.id)}>
                {t.title}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="kicker">我的规则（当……就……），最多 {topic.maxRules} 条</p>
          {rules.length === 0 ? (
            <div className="ws-empty">还没有规则。点「添加一条规则」，把条件和动作拼起来。</div>
          ) : (
            <div className="ws-rules">
              {rules.map((r, i) => (
                <div className="ws-rule" key={i}>
                  <select value={r.when} aria-label={`第 ${i + 1} 条规则的条件`} onChange={(e) => patch(i, { when: e.target.value })}>
                    {topic.conditions.map((c) => (<option key={c} value={c}>当{c}</option>))}
                  </select>
                  <span className="ws-arrow">→</span>
                  <select value={r.then} aria-label={`第 ${i + 1} 条规则的动作`} onChange={(e) => patch(i, { then: e.target.value })}>
                    {topic.actions.map((a) => (<option key={a} value={a}>就{a}</option>))}
                  </select>
                  <button className="ws-rule-del" type="button" aria-label={`删掉第 ${i + 1} 条规则`} onClick={() => setRules((rs) => removeRule(rs, i))}>×</button>
                </div>
              ))}
            </div>
          )}
          <div className="ws-actions" style={{ marginTop: 10 }}>
            <button className="btn btn-ghost btn-sm" type="button" disabled={rules.length >= topic.maxRules} onClick={() => setRules((rs) => addRule(rs, topic))}>
              {rules.length >= topic.maxRules ? `规则已经写满 ${topic.maxRules} 条` : "添加一条规则"}
            </button>
            <button className="btn btn-purple btn-sm" type="button" onClick={test}>测试我的发明</button>
          </div>
          <p className="ws-note">没有规则能用的时候，它会：{topic.defaultAction}。</p>
        </div>

        {results && (
          <>
            <div className={`ws-result ${allPass ? "ok" : "bad"}`}>
              {allPass
                ? `全部 ${results.length} 条情况都走对了（${score.pass}/${score.total}），可以保存你的小发明。`
                : `还有 ${results.filter((r) => !r.ok).length} 条情况没走对（${score.pass}/${score.total}）。`}
            </div>
            <div className="ws-cases">
              {results.map((r) => (
                <div key={r.caseId} className={`ws-case ${r.ok ? "good" : "bad"}`}>
                  <span className="ws-case-mark">{r.ok ? "✓" : "✗"}</span>
                  <div className="ws-case-main">
                    <b>{r.item}</b>
                    <span>情况：{r.input} · 实际：<em>{r.output}</em> · 期望：{r.expect}</span>
                  </div>
                </div>
              ))}
            </div>
            {!allPass && <p className="ws-say">小芽的建议：{suggestNext(rules, topic)}</p>}
          </>
        )}
      </div>

      <aside className="card ws-side">
        <div className="ws-field">
          <label htmlFor="inv-title">我的小发明</label>
          <input id="inv-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} />
        </div>

        <div className="ws-field">
          <label htmlFor="inv-reason">我改了什么？</label>
          <textarea id="inv-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="比如：我把纸和塑料放在一起，都算可回收…" />
        </div>

        <div className="ws-actions">
          <button className="btn btn-gold" type="button" disabled={busy || !allPass} onClick={save}>
            {busy ? "保存中…" : projectId ? "保存新版本" : "保存我的小发明"}
          </button>
        </div>
        {!allPass && <p className="ws-note">所有测试都变成 ✓ 以后，就能保存你的小发明。</p>}

        <div className="ws-declare">
          <textarea value={DECLARATION} readOnly aria-label="AI 协作声明" />
        </div>
        <p className="ws-note">这里是本地规则引擎按你写的「当……就……」逐条试出来的结果，没有调用真实模型。</p>

        {revisions.length > 0 && (
          <div className="ws-field">
            <label>历史版本</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {[...revisions].sort((a, b) => b.revision - a.revision).slice(0, 6).map((v) => (
                <div key={v.revision} className="ws-ver">
                  <b>v{v.revision}</b>
                  <span>{revisionTime(v.createdAt)} · {v.reason}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
