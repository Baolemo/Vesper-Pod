import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError, type Island, type MapData } from "../api";
import { useApp } from "../lib/store";
import { IslandIcon, LockIcon, StarIcon } from "../components/Icons";

const POS: Record<string, [number, number]> = {
  know: [128, 152],
  data: [326, 264],
  train: [172, 438],
  talk: [436, 512],
  detect: [672, 392],
  create: [768, 174],
};

export default function MapPage() {
  const { currentChild, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [map, setMap] = useState<MapData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentChild) return;
    setLoading(true);
    api<MapData>(`/api/children/${currentChild.id}/map`)
      .then(setMap)
      .catch((e) => setError(e instanceof ApiError ? e.message : "地图加载失败"))
      .finally(() => setLoading(false));
  }, [currentChild]);

  const selectedKey = params.get("island") ?? map?.islands.find((i) => i.unlocked && i.completed < i.total)?.key ?? "know";
  const selected = useMemo(() => map?.islands.find((i) => i.key === selectedKey) ?? null, [map, selectedKey]);

  if (loading) return <div className="page"><div className="card loading-card">正在展开探险地图…</div></div>;
  if (error || !map) return <div className="page"><div className="card error-card">{error || "地图不可用"}</div></div>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="crumb"><b>探险地图</b> / {map.child.nickname} · {map.child.grade} 年级</p>
          <h1>启明舱 · AI 超能力岛</h1>
        </div>
        <div className="head-chips">
          <span className="pill gold"><StarIcon size={13} /> {map.stars} 星火</span>
          <span className="pill mint">已点亮 {map.islands.filter((i) => i.completed > 0).length} / 6 座岛</span>
          <span className="pill plain">共 {map.islands.reduce((n, i) => n + i.total, 0)} 关</span>
        </div>
      </div>

      <div className="map-layout">
        <div className="map-card">
          <svg viewBox="0 0 920 640" preserveAspectRatio="xMidYMid slice" className="map-svg" role="img" aria-label="六岛地图">
            <defs>
              <linearGradient id="sea" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#332B6C" />
                <stop offset="55%" stopColor="#40367F" />
                <stop offset="100%" stopColor="#56489B" />
              </linearGradient>
              <linearGradient id="plat" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#A9EBD9" />
                <stop offset="55%" stopColor="#86DCC6" />
                <stop offset="100%" stopColor="#6ACBB5" />
              </linearGradient>
            </defs>
            <rect width="920" height="640" fill="url(#sea)" />
            <ellipse cx="460" cy="310" rx="430" ry="240" fill="#6C5CE0" opacity=".16" />
            <ellipse cx="460" cy="320" rx="420" ry="150" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="1.2" transform="rotate(-10 460 320)" />
            {[[60, 70, 4], [230, 90, 3], [300, 130, 4], [470, 70, 3], [540, 150, 4], [640, 90, 3], [830, 70, 4], [880, 200, 3], [560, 270, 3], [820, 320, 4], [60, 330, 3], [300, 400, 3], [560, 470, 4], [860, 480, 3], [380, 600, 3], [720, 590, 4], [60, 520, 4], [250, 580, 3]].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r / 2.4} fill={i % 3 === 0 ? "#FFE29A" : "#FFFFFF"} opacity={i % 3 === 0 ? 0.9 : 0.55} />
            ))}
            {map.islands.map((isl) => (
              <MapNode key={isl.key} isl={isl} selected={isl.key === selectedKey} onSelect={() => setParams({ island: isl.key })} />
            ))}
          </svg>
          <div className="map-legend">
            <span><i style={{ background: "#8FD9C4" }} />已完成</span>
            <span><i style={{ background: "#FBD68C" }} />进行中</span>
            <span><i style={{ background: "#B7A8F5" }} />可挑战</span>
            <span><i style={{ background: "#7C78A0" }} />未解锁</span>
          </div>
        </div>

        <aside className="card map-panel">
          {selected && (
            <>
              <p className="kicker">{selected.name} · {selected.scene}</p>
              <h2>{selected.name} · {selected.ability}</h2>
              <p className="desc">{selected.tagline}</p>
              <div className="chips">
                <span className="chip lav">{selected.ability}</span>
                <span className="chip mint">{selected.completed} / {selected.total} 关已完成</span>
                <span className="chip">{selected.unlocked ? "已解锁" : "完成上一座岛 2 关后解锁"}</span>
              </div>
              <div className="level-list">
                {selected.levels.map((lv) => (
                  <button
                    key={lv.id}
                    type="button"
                    className={`level-row ${lv.state === "completed" ? "done" : ""}`}
                    onClick={() => {
                      if (!selected.unlocked) return toast("这座岛还没有解锁，先完成前面的岛吧");
                      navigate(`/level/${lv.id}`);
                    }}
                  >
                    <span className="num">{String(lv.seq).padStart(2, "0")}</span>
                    <span className="lv-main">
                      <span className="lv-title">{lv.title}</span>
                      <span className="lv-sub">{lv.summary}</span>
                    </span>
                    <span className="lv-right">
                      {lv.state === "completed" ? (
                        <span className="stars">
                          {[1, 2, 3].map((n) => (
                            <StarIcon key={n} size={13} empty={n > lv.stars} />
                          ))}
                        </span>
                      ) : selected.unlocked ? (
                        <span className="lv-go">可挑战 →</span>
                      ) : (
                        <LockIcon />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              {selected.unlocked ? (
                <Link className="btn btn-gold cta" to={`/level/${selected.levels.find((l) => l.state !== "completed")?.id ?? selected.levels[0].id}`}>
                  {selected.levels.some((l) => l.state !== "completed") ? "继续挑战 →" : "复习关卡 →"}
                </Link>
              ) : (
                <button className="btn btn-ghost cta" type="button" disabled>
                  <LockIcon /> 尚未解锁
                </button>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function MapNode({ isl, selected, onSelect }: { isl: Island; selected: boolean; onSelect: () => void }) {
  const [x, y] = POS[isl.key] ?? [460, 320];
  const state = !isl.unlocked ? "未解锁" : isl.completed >= isl.total ? "已完成" : isl.completed > 0 ? "进行中" : "可挑战";
  const pill = {
    已完成: ["rgba(143,217,196,.95)", "#1B665C"],
    进行中: ["#FBD68C", "#6B4512"],
    可挑战: ["rgba(237,232,251,.94)", "#4A3E96"],
    未解锁: ["rgba(255,255,255,.14)", "#C9C3E8"],
  }[state] as [string, string];
  return (
    <g transform={`translate(${x},${y})`} onClick={onSelect} style={{ cursor: "pointer" }} role="button" aria-label={`${isl.name} ${state}`}>
      {selected && (
        <>
          <circle cx="0" cy="-40" r="86" fill="#8576E6" opacity=".22" />
          <circle cx="0" cy="-40" r="58" fill="none" stroke="#FFD98E" strokeWidth="2.4" strokeDasharray="3 7" strokeLinecap="round" />
        </>
      )}
      <ellipse cx="0" cy="18" rx="60" ry="26" fill="#1F1A52" opacity=".55" />
      <ellipse cx="0" cy="12" rx="60" ry="26" fill="#3E9A93" />
      <ellipse cx="0" cy="0" rx="60" ry="26" fill="url(#plat)" />
      <rect x="-36" y="-14" width="5" height="16" rx="2" fill="#B9825E" />
      <circle cx="-33" cy="-22" r="12" fill="#4FBCA1" />
      <circle cx="-40" cy="-26" r="9" fill="#8FE4CC" />
      <rect x="20" y="-22" width="18" height="20" rx="4" fill="#F3C49D" />
      <polygon points="18,-22 40,-22 29,-38" fill="#7A6BDB" />
      <circle cx="0" cy="-58" r="32" fill="#FFFDF8" stroke="#fff" strokeWidth="4" />
      <IslandIconSvg name={isl.icon} />
      <text x="0" y="66" textAnchor="middle" fill="#FFF8EA" fontSize="16.5" fontWeight="800" letterSpacing=".5">{isl.name}</text>
      <text x="0" y="84" textAnchor="middle" fill="#C6BFE9" fontSize="11.5" fontWeight="600">{isl.scene}</text>
      <g transform="translate(-37, 94)">
        <rect width="74" height="23" rx="11.5" fill={pill[0]} />
        <text x="37" y="15.6" textAnchor="middle" fontSize="11" fontWeight="800" fill={pill[1]}>{state}</text>
      </g>
    </g>
  );
}

function IslandIconSvg({ name }: { name: string }) {
  return (
    <foreignObject x="-23" y="-81" width="46" height="46">
      <div style={{ width: 46, height: 46 }}>
        <IslandIcon name={name} size={46} />
      </div>
    </foreignObject>
  );
}
