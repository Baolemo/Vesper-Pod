import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { SproutMark } from "../components/Icons";

interface AdminQuestion {
  id: string;
  levelId: string;
  levelTitle?: string;
  islandKey?: string;
  islandName?: string;
  step: string;
  type: string;
  prompt: string;
  payload: any;
  answer: any;
  explanation: string;
  version: number;
  status: string;
  sourceType: string;
  reviewedBy?: string;
  reviewedAt?: string;
  check: { ok: boolean; reasons: string[] };
}

const ISLANDS: [string, string][] = [
  ["", "全部岛屿"],
  ["know", "认识岛"],
  ["data", "数据岛"],
  ["train", "训练岛"],
  ["talk", "对话岛"],
  ["detect", "辨别岛"],
  ["create", "创造岛"],
];
const STATUS: [string, string][] = [
  ["", "全部状态"],
  ["published", "已发布"],
  ["draft", "草稿 / 待审核"],
  ["archived", "已下架"],
];

export default function Admin() {
  const [admin, setAdmin] = useState<{ id: number; email: string; name: string; role: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api<{ admin: any }>("/api/admin/me")
      .then((r) => setAdmin(r.admin))
      .catch(() => setAdmin(null))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <div className="boot">正在打开内容管理后台…</div>;
  if (!admin) return <AdminLogin onLogin={setAdmin} />;
  return <AdminConsole admin={admin} onLogout={() => setAdmin(null)} />;
}

function AdminLogin({ onLogin }: { onLogin: (a: any) => void }) {
  const [email, setEmail] = useState("admin@demo.local");
  const [password, setPassword] = useState("Admin1234!");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ admin: any }>("/api/admin/login", { method: "POST", body: { email, password } });
      onLogin(r.admin);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "登录失败");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-login">
      <div className="card auth-card">
        <div className="brand" style={{ marginBottom: 14 }}>
          <span className="brand-mark"><SproutMark /></span>
          <span className="brand-text"><strong>启明舱</strong><small>内容管理后台</small></span>
        </div>
        <h2>管理员登录</h2>
        <div className="field">
          <label htmlFor="a-email">管理员邮箱</label>
          <input id="a-email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="a-password">密码</label>
          <input id="a-password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-purple btn-lg btn-block" type="button" disabled={busy} onClick={submit}>
          {busy ? "请稍候…" : "登录后台"}
        </button>
        <p className="muted small auth-hint">演示账号：admin@demo.local / Admin1234!</p>
        <p className="auth-admin-link"><Link to="/">← 返回家长端</Link></p>
      </div>
    </div>
  );
}

function AdminConsole({ admin, onLogout }: { admin: any; onLogout: () => void }) {
  const [overview, setOverview] = useState<any>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [status, setStatus] = useState("");
  const [island, setIsland] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminQuestion | null>(null);
  const [toastMsg, setToastMsg] = useState("");
  const [genIsland, setGenIsland] = useState("know");
  const [genTopic, setGenTopic] = useState("身边的 AI");
  const [genCount, setGenCount] = useState(2);
  const [genBusy, setGenBusy] = useState(false);
  const [importText, setImportText] = useState("");
  const [importResult, setImportResult] = useState("");

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(""), 2600);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, qs] = await Promise.all([
        api<any>("/api/admin/overview"),
        api<AdminQuestion[]>(`/api/admin/questions?status=${status}&island=${island}`),
      ]);
      setOverview(ov);
      setQuestions(qs);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [status, island]);

  useEffect(() => {
    void load();
  }, [load]);

  const review = async (q: AdminQuestion, action: "approve" | "reject" | "unpublish") => {
    try {
      await api(`/api/admin/questions/${q.id}/review`, { method: "POST", body: { action, comment: action === "approve" ? "机检通过，人工审核通过" : "" } });
      notify(action === "approve" ? `已发布：${q.id}` : action === "reject" ? `已退回：${q.id}` : `已下架：${q.id}`);
      setSelected(null);
      await load();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "操作失败");
    }
  };

  const generate = async () => {
    setGenBusy(true);
    try {
      const r = await api<{ created: any[]; provider: string }>("/api/admin/questions/generate", {
        method: "POST",
        body: { island: genIsland, topic: genTopic, count: genCount },
      });
      notify(`已生成 ${r.created.length} 道候选题（${r.provider}），请审核后发布`);
      setStatus("draft");
      await load();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "生成失败");
    } finally {
      setGenBusy(false);
    }
  };

  const exportAll = async () => {
    try {
      const list = await api<any[]>("/api/admin/questions/export");
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "vesper-questions.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      notify(`已导出 ${list.length} 道题目`);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "导出失败");
    }
  };

  const importJson = async () => {
    setImportResult("");
    try {
      const parsed = JSON.parse(importText);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      const r = await api<{ created: string[]; errors: { index: number; reasons: string[] }[] }>("/api/admin/questions/import", { method: "POST", body: { questions: list } });
      setImportResult(`导入成功 ${r.created.length} 道，失败 ${r.errors.length} 道。${r.errors.map((e) => `第 ${e.index + 1} 条：${e.reasons.join("；")}`).join(" ")}`);
      setImportText("");
      setStatus("draft");
      await load();
    } catch (e) {
      setImportResult(e instanceof ApiError ? e.message : "JSON 格式不正确，请检查后再导入");
    }
  };

  return (
    <div className="admin-shell">
      <header className="admin-bar">
        <div className="brand">
          <span className="brand-mark"><SproutMark /></span>
          <span className="brand-text"><strong>启明舱</strong><small>内容管理后台</small></span>
        </div>
        <div className="admin-bar-right">
          <span className="muted small">{admin.name}（{admin.role}）</span>
          <Link className="btn btn-ghost btn-sm" to="/teacher">教师端</Link>
          <Link className="btn btn-ghost btn-sm" to="/">返回家长端</Link>
          <button className="btn btn-ghost btn-sm" type="button" onClick={async () => { await api("/api/admin/logout", { method: "POST" }).catch(() => undefined); onLogout(); }}>
            退出
          </button>
        </div>
      </header>

      <main className="page">
        <div className="page-head">
          <div>
            <p className="crumb"><b>内容管理</b> / 题目审核与发布</p>
            <h1>题目审核台</h1>
          </div>
          <div className="head-chips">
            <button className="btn btn-ghost btn-sm" type="button" onClick={exportAll}>导出全部题目 JSON</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => void load()}>刷新</button>
          </div>
        </div>

        {overview && (
          <div className="stat-row">
            <div className="stat"><div className="s-lab">题目总数</div><div className="s-val">{overview.questions}</div><div className="s-delta">关卡 {overview.levels} 个</div></div>
            <div className="stat"><div className="s-lab">已发布</div><div className="s-val">{overview.published}</div><div className="s-delta">学生端可见</div></div>
            <div className="stat"><div className="s-lab">草稿 / 待审核</div><div className="s-val">{overview.draft}</div><div className="s-delta">机检后人工审核</div></div>
            <div className="stat"><div className="s-lab">家庭 / 孩子</div><div className="s-val">{overview.parents}<small>户</small></div><div className="s-delta">{overview.children} 个孩子 · {overview.attempts} 次作答 · AI：{overview.aiProvider}</div></div>
          </div>
        )}

        <div className="admin-grid">
          <section className="panel admin-generate">
            <div className="panel-head">
              <h3>AI 生成候选题</h3>
              <span>先生成草稿，机检 + 人工审核后才发布</span>
            </div>
            <div className="field-row">
              <div className="field">
                <label>岛屿</label>
                <select className="select" value={genIsland} onChange={(e) => setGenIsland(e.target.value)}>
                  {ISLANDS.filter(([k]) => k).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                </select>
              </div>
              <div className="field">
                <label>数量</label>
                <select className="select" value={genCount} onChange={(e) => setGenCount(Number(e.target.value))}>
                  {[1, 2, 3, 5].map((n) => (<option key={n} value={n}>{n} 道</option>))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>主题关键词</label>
              <input className="input" value={genTopic} onChange={(e) => setGenTopic(e.target.value)} maxLength={40} />
            </div>
            <button className="btn btn-purple" type="button" disabled={genBusy} onClick={generate}>
              {genBusy ? "生成中…" : "生成候选题"}
            </button>
            <p className="muted small">真实模型未配置时会自动降级或提示；当前服务由服务端环境变量 AI_PROVIDER 决定。</p>

            <div className="divider" />
            <div className="panel-head">
              <h3>JSON 导入</h3>
              <span>数组或 {"{ questions: [...] }"}</span>
            </div>
            <textarea className="input import-box" value={importText} onChange={(e) => setImportText(e.target.value)} placeholder='[{"id":"custom-1","levelId":"know-l1","step":"observe","seq":9,"type":"single_choice","prompt":"...","payload":{"options":[{"id":"a","text":"A"},{"id":"b","text":"B"}]},"answer":"A","explanation":"..."}]' />
            <button className="btn btn-ghost btn-sm" type="button" onClick={importJson}>校验并导入为草稿</button>
            {importResult && <p className="small import-result">{importResult}</p>}
          </section>

          <section className="panel admin-list">
            <div className="panel-head">
              <h3>题目列表</h3>
              <div className="filters">
                <select className="select input-sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="状态筛选">
                  {STATUS.map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                </select>
                <select className="select input-sm" value={island} onChange={(e) => setIsland(e.target.value)} aria-label="岛屿筛选">
                  {ISLANDS.map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                </select>
              </div>
            </div>
            {loading ? (
              <p className="muted">加载中…</p>
            ) : questions.length === 0 ? (
              <p className="muted">这个筛选条件下没有题目。</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>题目</th>
                      <th>岛屿 / 关卡</th>
                      <th>类型</th>
                      <th>版本</th>
                      <th>状态</th>
                      <th>机检</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questions.map((q) => (
                      <tr key={q.id}>
                        <td className="q-cell">
                          <b>{q.prompt}</b>
                          <span>{q.id}</span>
                        </td>
                        <td>{q.islandName ?? "未归类"}<br /><span className="sub">{q.levelTitle ?? q.levelId}</span></td>
                        <td>{q.type}</td>
                        <td>v{q.version}</td>
                        <td>
                          <span className={`pill ${q.status === "published" ? "mint" : q.status === "draft" ? "gold" : "plain"}`}>
                            {q.status === "published" ? "已发布" : q.status === "draft" ? "待审核" : "已下架"}
                          </span>
                        </td>
                        <td>{q.check.ok ? <span className="pill mint">通过</span> : <span className="pill rose" title={q.check.reasons.join("；")}>未通过</span>}</td>
                        <td className="action-cell">
                          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setSelected(q)}>查看</button>
                          {q.status !== "published" && q.check.ok && (
                            <button className="btn btn-gold btn-sm" type="button" onClick={() => review(q, "approve")}>通过并发布</button>
                          )}
                          {q.status === "published" && (
                            <button className="btn btn-ghost btn-sm" type="button" onClick={() => review(q, "unpublish")}>下架</button>
                          )}
                          {q.status === "draft" && (
                            <button className="btn btn-ghost btn-sm" type="button" onClick={() => review(q, "reject")}>退回</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {selected && (
        <div className="modal-mask" role="dialog" aria-modal="true" aria-label="题目详情" onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
          <div className="modal-card">
            <div className="modal-head">
              <h3>题目详情 · {selected.id}</h3>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setSelected(null)}>关闭</button>
            </div>
            <p className="small muted">{selected.islandName} · {selected.levelTitle} · {selected.type} · v{selected.version} · 来源：{selected.sourceType}</p>
            <div className="modal-block"><b>题干</b><p>{selected.prompt}</p></div>
            <div className="modal-block"><b>Payload</b><pre>{JSON.stringify(selected.payload, null, 2)}</pre></div>
            <div className="modal-block"><b>答案</b><pre>{JSON.stringify(selected.answer)}</pre></div>
            <div className="modal-block"><b>解析</b><p>{selected.explanation}</p></div>
            <div className="modal-block"><b>机检结果</b><p>{selected.check.ok ? "通过：结构、答案与适龄检查均正常。" : selected.check.reasons.join("；")}</p></div>
            <div className="modal-actions">
              {selected.status !== "published" && selected.check.ok && (
                <button className="btn btn-gold" type="button" onClick={() => review(selected, "approve")}>通过并发布</button>
              )}
              {selected.status === "published" && (
                <button className="btn btn-ghost" type="button" onClick={() => review(selected, "unpublish")}>下架题目</button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className={`toast ${toastMsg ? "show" : ""}`} role="status"><span>{toastMsg}</span></div>
    </div>
  );
}
