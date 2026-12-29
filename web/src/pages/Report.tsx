import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, type Child, type ReportData } from "../api";
import { useApp } from "../lib/store";
import { CheckIcon, LockIcon, Mascot, Spark, StarIcon } from "../components/Icons";
import { GAME_META, type GameId } from "../lib/challenges";
import { BAND_IDS, BANDS, bandFromGrade, normalizeBand } from "../lib/ageBand";

const PERIODS: [ReportData["period"], string][] = [
  ["week", "本周"],
  ["month", "本月"],
  ["all", "全部"],
];

export default function Report() {
  const { currentChild, children, refresh, toast } = useApp();
  const [period, setPeriod] = useState<ReportData["period"]>("week");
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const load = useCallback(async () => {
    if (!currentChild) return;
    setLoading(true);
    setError("");
    try {
      setReport(await api<ReportData>(`/api/children/${currentChild.id}/report?period=${period}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "报告加载失败");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [currentChild, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const aiSummary = async () => {
    if (!currentChild) return;
    setAiBusy(true);
    try {
      const r = await api<ReportData>(`/api/children/${currentChild.id}/report?period=${period}&ai=1`);
      setReport(r);
      toast("已更新成长摘要");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "生成失败");
    } finally {
      setAiBusy(false);
    }
  };

  const exportJson = async () => {
    if (!currentChild) return;
    try {
      const data = await api(`/api/children/${currentChild.id}/export`);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vesper-${currentChild.nickname}-data.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("已导出孩子的全部数据（JSON）");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "导出失败");
    }
  };

  const deleteChild = async () => {
    if (!currentChild) return;
    if (!window.confirm(`确定要删除「${currentChild.nickname}」的全部学习记录吗？此操作不可恢复。`)) return;
    try {
      await api(`/api/children/${currentChild.id}`, { method: "DELETE" });
      toast("孩子档案及学习记录已删除");
      await refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "删除失败");
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="crumb"><b>家长中心</b> / 成长档案</p>
          <h1>{currentChild ? `${currentChild.nickname}的 AI 素养报告` : "成长档案"}</h1>
        </div>
        <div className="report-head-right">
          <div className="seg" role="tablist" aria-label="时间范围">
            {PERIODS.map(([key, label]) => (
              <button key={key} type="button" className={period === key ? "on" : ""} onClick={() => setPeriod(key)}>
                {label}
              </button>
            ))}
          </div>
          {currentChild && (
            <>
              <a className="btn btn-ghost btn-sm" href={`/api/children/${currentChild.id}/report/export?period=${period}`} download>
                导出 CSV
              </a>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => window.print()}>
                打印报告
              </button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card loading-card">正在统计学习记录…</div>
      ) : error || !report ? (
        <div className="card empty-card">
          <Spark size={28} color="#B7A8F5" />
          <h2>这段时间还没有学习记录</h2>
          <p className="muted">{error || "去探险地图选择一座岛，完成第一关后这里就会出现真实的统计数据。"}</p>
          <Link className="btn btn-gold" to="/map">去探险地图</Link>
        </div>
      ) : (
        <>
          <div className="stat-row">
            <Stat label="完成关卡" value={report.stats.levelsCompleted} unit="关" delta={report.stats.levelsDelta > 0 ? `+${report.stats.levelsDelta} 新增` : "与上期持平"} />
            <Stat label="首次作答题目" value={report.stats.questions} unit="题" delta={`首次答对 ${report.stats.correctFirst} 题`} />
            <Stat label="首次正确率" value={report.stats.firstAccuracy} unit="%" delta="只统计每道题的第一次作答" />
            <Stat label="有效学习时长" value={report.stats.minutes} unit="分钟" delta={`复练 ${report.stats.retryCount} 次 · 空闲不计时`} />
            <Stat label="提示词追问" value={report.stats.promptFollowups} unit="次" delta="对话岛多轮追问互动次数" />
          </div>

          <div className="age-guide-line">
            <b>{report.ageGuide.name}（{report.ageGuide.age}）</b>
            <span>　适龄建议：{report.ageGuide.advice} 建议单次 {report.ageGuide.session}。</span>
          </div>

          <div className="report-grid">
            <div className="panel">
              <div className="panel-head">
                <h3>AI 素养六力雷达</h3>
                <span>对标《中小学生人工智能素养框架（2026年版）》</span>
              </div>
              <div className="radar-wrap">
                <Radar data={report.radar} />
                <div className="radar-side">
                  <div className="rs-title">已覆盖 {report.coverage.covered} / {report.coverage.total} 项指标</div>
                  <div className="rs-list">
                    {report.radar.map((r) => (
                      <div className="rs-row" key={r.key}>
                        <i style={{ background: colorOf(r.key) }} />
                        {r.ability}
                        <b>{r.score}</b>
                      </div>
                    ))}
                  </div>
                  <div className="rs-note">
                    {report.weakPoints.length ? (
                      <>
                        <b>下一步建议：</b>可以优先复习「{report.weakPoints[0].name}」，再做几道错题复练。
                      </>
                    ) : (
                      <>
                        <b>下一步建议：</b>继续探索还没点亮的岛屿，让六项能力都得到练习。
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="coverage">
                {report.coverage.items.map((it) => (
                  <span key={it.code} className={`cov-chip ${it.covered ? "on" : ""}`} title={`${it.dimension} · ${it.name}`}>
                    {it.covered ? <CheckIcon size={10} /> : <LockIcon size={10} />}
                    {it.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <h3>本周学习节奏</h3>
                <span>每日提醒：{report.child.dailyLimitMin} 分钟</span>
              </div>
              <div className="week-bars">
                {report.daily.map((d, i) => {
                  const max = Math.max(10, ...report.daily.map((x) => x.minutes));
                  return (
                    <div key={d.day} className={`wbar ${i === report.daily.length - 1 ? "today" : ""}`}>
                      <span className="wb-val">{d.minutes || ""}</span>
                      <div className="wb-col" style={{ height: `${Math.max(5, (d.minutes / max) * 100)}%` }} />
                      <span className="wb-day">{d.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="summary-box">
                <div className="summary-head">
                  <b>成长摘要</b>
                  <button className="btn btn-ghost btn-sm" type="button" disabled={aiBusy} onClick={aiSummary}>
                    {aiBusy ? "生成中…" : "AI 生成摘要"}
                  </button>
                </div>
                <p>{report.summary}</p>
                <span className="muted small">AI 只读取脱敏统计（不包含真实姓名、学校、联系方式）；当前服务：{report.aiProvider ?? "mock"}</span>
              </div>
            </div>
          </div>

          <div className="report-grid two">
            <div className="panel">
              <div className="panel-head">
                <h3>游戏岛探索</h3>
                <span>已完成挑战关 {report.gameExploration.completed} 次</span>
              </div>
              {report.gameExploration.games.every((g) => g.runs === 0) && !report.gameExploration.latestInsight ? (
                <p className="muted">还没有玩过挑战关。去 <Link to="/play">小芽游戏岛</Link> 试试六款动手实验游戏吧。</p>
              ) : (
                <>
                  <div className="game-explore-list">
                    {report.gameExploration.games.map((g) => (
                      <div className="game-explore-row" key={g.gameId}>
                        <span className="ge-name">{GAME_META[g.gameId as GameId]?.title ?? g.gameId}</span>
                        <span className="ge-stars" aria-label={`最高 ${g.bestStars} 颗星`}>
                          {[1, 2, 3].map((n) => (
                            <StarIcon key={n} size={13} empty={n > g.bestStars} />
                          ))}
                        </span>
                        <span className="ge-meta">{g.runs ? `${g.completed} 次完成 · ${g.lastAt ? g.lastAt.slice(0, 10) : "—"}` : "还没尝试"}</span>
                      </div>
                    ))}
                  </div>
                  {report.gameExploration.latestInsight ? (
                    <div className="game-insight">
                      <b>最近的发现卡</b>
                      <p>{report.gameExploration.latestInsight}</p>
                    </div>
                  ) : null}
                  {report.gameExploration.whyCount ? (
                    <p className="muted small">9–12 岁「说说你的理由」已作答 {report.gameExploration.whyCount} 次。</p>
                  ) : null}
                </>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <h3>需要再练一练</h3>
                <span>错题 {report.stats.wrongTotal} 道 · 已掌握 {report.stats.wrongMastered} 道</span>
              </div>
              {report.weakPoints.length === 0 ? (
                <p className="muted">这段时间没有发现薄弱知识点，继续保持！</p>
              ) : (
                <div className="weak-list">
                  {report.weakPoints.map((w) => (
                    <div className="weak-row" key={w.knowledgePoint}>
                      <span className="w-ic">{w.name.slice(0, 1)}</span>
                      <span className="w-main">
                        <b>{w.name}</b>
                        <span>首次作答错误 {w.wrongCount} 次</span>
                      </span>
                      <Link className="btn btn-ghost btn-sm" to="/wrong">去复练</Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <h3>获得的徽章</h3>
                <span>不排名 · 不攀比 · 记录努力</span>
              </div>
              {report.badges.length === 0 ? (
                <p className="muted">完成第一个关卡就能获得第一枚徽章。</p>
              ) : (
                <div className="badges">
                  {report.badges.map((b) => (
                    <div className="badge-item" key={b.code}>
                      <span className="b-art"><StarIcon size={24} /></span>
                      <b>{b.name}</b>
                      <span>{b.description}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="privacy-line">
                <CheckIcon size={12} color="#2F9E8F" /> 数据仅保存在家庭账号内 · 已开启每日 {report.child.dailyLimitMin} 分钟提醒 · 可随时导出或删除
              </p>
            </div>
          </div>
        </>
      )}

      <ChildManager />

      <div className="report-foot">
        <p className="muted small">
          统计口径：首次正确率只统计每道题的第一次作答；复练单独统计；有效学习时长按有效会话计算，连续 90 秒无操作不计入。
        </p>
      </div>
      <div className="danger-zone">
        <div>
          <b>数据导出与删除</b>
          <p className="muted small">家长可以导出孩子的全部学习数据，或删除孩子档案及关联数据（不可恢复）。</p>
        </div>
        <div className="danger-actions">
          <button className="btn btn-ghost btn-sm" type="button" onClick={exportJson}>导出全部数据</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={deleteChild} disabled={!currentChild}>删除当前孩子档案</button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, unit, delta }: { label: string; value: number; unit: string; delta: string }) {
  return (
    <div className="stat">
      <div className="s-lab">{label}</div>
      <div className="s-val">{value}<small>{unit}</small></div>
      <div className="s-delta">{delta}</div>
    </div>
  );
}

export function colorOf(key: string): string {
  return (
    { know: "#6C5BC9", data: "#3BBFA4", train: "#F0A94A", talk: "#5B9BE6", detect: "#E0A33A", create: "#E88AA0" }[key] ?? "#6C5BC9"
  );
}

function Radar({ data }: { data: ReportData["radar"] }) {
  const cx = 165;
  const cy = 120;
  const R = 76;
  const n = data.length || 6;
  const pt = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const ring = (k: number) => Array.from({ length: n }, (_, i) => pt(i, R * k).join(",")).join(" ");
  const values = data.map((d, i) => pt(i, (d.score / 100) * R));
  const poly = values.map((p) => p.join(",")).join(" ");
  return (
    <svg viewBox="0 0 330 240" role="img" aria-label="AI 素养六力雷达图">
      {[0.25, 0.5, 0.75, 1].map((k) => (
        <polygon key={k} points={ring(k)} fill={k === 1 ? "rgba(237,232,251,.55)" : "none"} stroke="#E4DDF2" strokeWidth="1.2" />
      ))}
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#E9E2F3" strokeWidth="1.2" />;
      })}
      <polygon points={poly} fill="rgba(133,118,230,.32)" stroke="#6C5BC9" strokeWidth="2.6" strokeLinejoin="round" />
      {values.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4" fill="#FFFDF8" stroke={colorOf(data[i].key)} strokeWidth="2.4" />
      ))}
      {data.map((d, i) => {
        const [x, y] = pt(i, R + 22);
        const anchor = Math.abs(x - cx) < 8 ? "middle" : x > cx ? "start" : "end";
        return (
          <text key={d.key} x={x} y={y + 4} textAnchor={anchor} fontSize="11.5" fontWeight="700" fill="#5F5C7B" fontFamily="Microsoft YaHei, sans-serif">
            {d.ability}
          </text>
        );
      })}
    </svg>
  );
}

function ChildManager() {
  const { children, currentChild, setCurrentChildId, refresh, toast } = useApp();
  const [nickname, setNickname] = useState("");
  const [grade, setGrade] = useState(3);
  const [editing, setEditing] = useState<Child | null>(null);
  const [editName, setEditName] = useState("");
  const [editGrade, setEditGrade] = useState(3);
  const [editLimit, setEditLimit] = useState(30);
  const [editBand, setEditBand] = useState<"3-5" | "6-8" | "9-12">("9-12");

  const add = async () => {
    if (!nickname.trim()) return toast("请填写孩子昵称");
    try {
      await api("/api/children", { method: "POST", body: { nickname: nickname.trim(), grade } });
      setNickname("");
      await refresh();
      toast("已添加孩子档案");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "添加失败");
    }
  };

  const save = async () => {
    if (!editing) return;
    try {
      await api(`/api/children/${editing.id}`, { method: "PATCH", body: { nickname: editName.trim(), grade: editGrade, dailyLimitMin: editLimit, ageBand: editBand } });
      setEditing(null);
      await refresh();
      toast("已保存");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "保存失败");
    }
  };

  return (
    <div className="panel child-manager">
      <div className="panel-head">
        <h3>孩子档案管理</h3>
        <span>每个孩子的进度、错题、徽章与报告完全独立</span>
      </div>
      <div className="child-rows">
        {children.map((c) => (
          <div key={c.id} className={`child-row ${currentChild?.id === c.id ? "on" : ""}`}>
            <div className="child-avatar"><Mascot size={30} /></div>
            <div className="child-main">
              <b>{c.nickname}</b>
              <span>{c.grade} 年级 · {BANDS[normalizeBand(c.ageBand) ?? bandFromGrade(c.grade)].name}（建议单次 {BANDS[normalizeBand(c.ageBand) ?? bandFromGrade(c.grade)].session}） · 每日提醒 {c.dailyLimitMin} 分钟</span>
            </div>
            {editing?.id === c.id ? (
              <div className="child-edit">
                <input className="input input-sm" value={editName} maxLength={12} onChange={(e) => setEditName(e.target.value)} aria-label="昵称" />
                <select className="select input-sm" value={editGrade} onChange={(e) => setEditGrade(Number(e.target.value))} aria-label="年级">
                  {[1, 2, 3, 4, 5, 6].map((g) => (<option key={g} value={g}>{g} 年级</option>))}
                </select>
                <select className="select input-sm" value={editLimit} onChange={(e) => setEditLimit(Number(e.target.value))} aria-label="每日时长提醒">
                  {[15, 20, 30, 45, 60].map((m) => (<option key={m} value={m}>{m} 分钟</option>))}
                </select>
                <select className="select input-sm" value={editBand} onChange={(e) => setEditBand(e.target.value as "3-5" | "6-8" | "9-12")} aria-label="年龄阶段">
                  {BAND_IDS.map((b) => (<option key={b} value={b}>{BANDS[b].name} · {b} 岁</option>))}
                </select>
                <button className="btn btn-gold btn-sm" type="button" onClick={save}>保存</button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing(null)}>取消</button>
              </div>
            ) : (
              <div className="child-actions">
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setCurrentChildId(c.id)} disabled={currentChild?.id === c.id}>
                  {currentChild?.id === c.id ? "当前查看" : "切换查看"}
                </button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setEditing(c); setEditName(c.nickname); setEditGrade(c.grade); setEditLimit(c.dailyLimitMin); setEditBand(normalizeBand(c.ageBand) ?? bandFromGrade(c.grade)); }}>
                  编辑
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="child-add">
        <input className="input input-sm" value={nickname} maxLength={12} onChange={(e) => setNickname(e.target.value)} placeholder="孩子昵称（请勿填真实姓名）" aria-label="新孩子昵称" />
        <select className="select input-sm" value={grade} onChange={(e) => setGrade(Number(e.target.value))} aria-label="新孩子年级">
          {[1, 2, 3, 4, 5, 6].map((g) => (<option key={g} value={g}>{g} 年级</option>))}
        </select>
        <button className="btn btn-gold btn-sm" type="button" onClick={add}>添加孩子</button>
      </div>
    </div>
  );
}
