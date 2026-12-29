import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError, type MapData, type Island } from "../api";
import { useApp } from "../lib/store";
import { ArrowIcon, CheckIcon, IslandIcon, LockIcon, Spark, StarIcon } from "../components/Icons";
import IslandArt from "../components/IslandArt";
import { BANDS, bandFromGrade, normalizeBand } from "../lib/ageBand";

export default function Home() {
  const { currentChild, children, refresh, toast } = useApp();
  const [map, setMap] = useState<MapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nickname, setNickname] = useState("");
  const [grade, setGrade] = useState(3);
  const navigate = useNavigate();

  useEffect(() => {
    if (!currentChild) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    api<MapData>(`/api/children/${currentChild.id}/map`)
      .then(setMap)
      .catch((e) => setError(e instanceof ApiError ? e.message : "学习地图加载失败"))
      .finally(() => setLoading(false));
  }, [currentChild]);

  const addChild = async () => {
    if (!nickname.trim()) return toast("请先填写孩子的昵称");
    try {
      await api("/api/children", { method: "POST", body: { nickname: nickname.trim(), grade } });
      setNickname("");
      await refresh();
      toast("孩子档案创建好了");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "创建失败");
    }
  };

  if (children.length === 0) {
    return (
      <div className="page">
        <div className="card empty-card">
          <h1>先为孩子创建一个学习档案吧</h1>
          <p className="muted">只需要一个昵称和年级。请使用昵称，不要填写真实姓名、学校或联系方式。</p>
          <div className="empty-form">
            <div className="field">
              <label htmlFor="nick">孩子昵称</label>
              <input id="nick" className="input" value={nickname} maxLength={12} onChange={(e) => setNickname(e.target.value)} placeholder="例如：小满" />
            </div>
            <div className="field">
              <label htmlFor="grade">年级</label>
              <select id="grade" className="select" value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={g}>
                    {g} 年级
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-gold" type="button" onClick={addChild}>
              创建档案
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <div className="page"><div className="card loading-card">正在加载探索进度…</div></div>;
  if (error || !map) return <div className="page"><div className="card error-card">{error || "没有加载到学习地图"} <button className="btn btn-ghost btn-sm" type="button" onClick={() => location.reload()}>重试</button></div></div>;

  const nextLevel = map.islands.filter((i) => i.unlocked).flatMap((i) => i.levels.map((l) => ({ ...l, island: i }))).find((l) => l.state !== "completed");
  const lit = map.islands.filter((i) => i.completed > 0).length;
  const band = normalizeBand(map.child.ageBand) ?? bandFromGrade(map.child.grade);
  const bandInfo = BANDS[band];
  const todayMinutes = map.todayMinutes ?? 0;
  const overSuggested = todayMinutes > bandInfo.sessionMinutes[1];

  return (
    <div className="page">
      <div className="hero">
        <div className="hero-copy">
          <p className="hero-eyebrow">
            {map.child.nickname} · {map.child.grade} 年级 · <b>AI 探险季</b>
            <span className="hero-band">{bandInfo.name} · {bandInfo.age}</span>
          </p>
          <h1>和小芽一起<br />玩懂 AI 的秘密</h1>
          <p className="hero-sub">观察、预测、实验、创造。每一次探索，都让你更懂 AI 一点点。</p>
          <div className="hero-actions">
            {nextLevel ? (
              <Link className="btn btn-gold btn-lg" to={`/level/${nextLevel.id}`}>
                继续探索 <ArrowIcon size={18} color="#3B2F6B" />
              </Link>
            ) : (
              <Link className="btn btn-gold btn-lg" to="/map">
                去探险地图 <ArrowIcon size={18} color="#3B2F6B" />
              </Link>
            )}
            <Link className="hero-ghost" to="/play">玩一会儿小游戏</Link>
            <Link className="hero-ghost" to="/map">
              今日任务 · {nextLevel ? nextLevel.title : "选择一座岛"}
            </Link>
          </div>
          <div className="hero-meta">
            <span><Spark size={13} /> 已点亮 {lit} / 6 座岛</span>
            <span><StarIcon size={13} /> 收集 {map.stars} 颗星火</span>
            <span>建议单次 {bandInfo.session}</span>
          </div>
          {overSuggested ? (
            <div className="hero-band-remind" role="note">
              今天已经学习约 {todayMinutes} 分钟啦，超过「{bandInfo.name}」建议的单次 {bandInfo.session}。先休息一下眼睛，下次再继续探索吧。
            </div>
          ) : null}
        </div>
        <div className="hero-art"><IslandArt /></div>
      </div>

      <div className="section-head">
        <h2>AI 超能力岛</h2>
        <span>六座小岛，六种让 AI 变聪明的本领</span>
      </div>
      <div className="island-grid">
        {map.islands.map((isl) => (
          <IslandCard key={isl.key} isl={isl} />
        ))}
      </div>

      {nextLevel && (
        <div className="today-strip">
          <span className="tag">今日任务</span>
          <span className="txt">
            {nextLevel.title} <small>{nextLevel.island.name} · 约 {nextLevel.minutes} 分钟</small>
          </span>
          <Link className="go" to={`/level/${nextLevel.id}`}>
            继续挑战 →
          </Link>
        </div>
      )}
    </div>
  );
}

function IslandCard({ isl }: { isl: Island }) {
  const pct = isl.total ? Math.round((isl.completed / isl.total) * 100) : 0;
  const stateText = !isl.unlocked ? "未解锁" : isl.completed >= isl.total ? "已完成" : isl.completed > 0 ? "进行中" : "可挑战";
  const dot = !isl.unlocked ? <LockIcon /> : isl.completed >= isl.total ? <CheckIcon color="#237E72" /> : <Spark size={12} color="#6C5BC9" />;
  return (
    <Link className={`island-card ${!isl.unlocked ? "locked" : ""} ${isl.completed > 0 && isl.completed < isl.total ? "current" : ""}`} to={isl.unlocked ? `/map?island=${isl.key}` : "/map"}>
      <span className="state-dot" style={{ background: isl.completed >= isl.total ? "#DDF3EC" : "#EDE8FB", color: "#6C5BC9" }}>
        {dot}
      </span>
      <div className={`island-art ${isl.color}`}>
        <IslandIcon name={isl.icon} size={58} />
      </div>
      <h3>{isl.name} · {isl.scene}</h3>
      <p className="is-sub">{isl.tagline}</p>
      <div className="is-foot">
        <div className="is-progress">
          <span>{stateText}</span>
          <span>{isl.completed} / {isl.total} 关</span>
        </div>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      </div>
    </Link>
  );
}
