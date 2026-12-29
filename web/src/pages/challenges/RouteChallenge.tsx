import { useCallback, useEffect, useRef, useState } from "react";
import { ChallengeFrame, ChallengeWhy, DiscoveryCard, DockCard, FeedbackBox, TaskAside } from "../challengeKit";
import { useAgeBand } from "../../lib/useAgeBand";
import { hintFor } from "../../lib/ageBand";
import { useChallengeRun } from "../challengeRun";
import { MAPS, cellKey, isAdjacent, isWall, manhattan, runPlan, shortestPath, sameCell, type Cell } from "../../lib/routeGame";

const CELL_PAD = { x: 30, y: 54, w: 590, h: 352 };

function arrowDelta(key: string): [number, number] | null {
  if (key === "ArrowUp") return [-1, 0];
  if (key === "ArrowDown") return [1, 0];
  if (key === "ArrowLeft") return [0, -1];
  if (key === "ArrowRight") return [0, 1];
  return null;
}

export default function RouteChallenge() {
  const run = useChallengeRun("route");
  const { band } = useAgeBand();
  const level = run.level;
  const map = MAPS[level];
  const [path, setPath] = useState<Cell[]>([map.start]);
  const [walking, setWalking] = useState<number | null>(null);
  const [result, setResult] = useState<{ ok: boolean; stars: number; text: string } | null>(null);
  const [hint, setHint] = useState("");
  const [failCount, setFailCount] = useState(0);
  const [showShortest, setShowShortest] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [shake, setShake] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const shakeRef = useRef<number | undefined>(undefined);
  const shortestRef = useRef<number | undefined>(undefined);

  const clearTimers = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (shakeRef.current) window.clearTimeout(shakeRef.current);
    if (shortestRef.current) window.clearTimeout(shortestRef.current);
  }, []);

  useEffect(() => {
    const m = MAPS[level];
    clearTimers();
    setPath([m.start]);
    setWalking(null);
    setResult(null);
    setHint("");
    setFailCount(0);
    setShowShortest(false);
    setShowDiscovery(false);
    return clearTimers;
  }, [level, clearTimers]);

  const end = path[path.length - 1];
  const steps = path.length - 1;
  const atGoal = sameCell(end, map.goal);
  const leftEstimate = manhattan(end, map.goal);
  const running = walking !== null;
  const shownIndex = running ? Math.min(walking, path.length - 1) : path.length - 1;
  const batteryLeft = running ? Math.max(0, map.battery - walking) : map.battery;

  const cell = Math.min(CELL_PAD.w / map.cols, CELL_PAD.h / map.rows);
  const ox = CELL_PAD.x + (CELL_PAD.w - cell * map.cols) / 2;
  const oy = CELL_PAD.y + (CELL_PAD.h - cell * map.rows) / 2;
  const cx = (c: Cell) => ox + c[1] * cell + cell / 2;
  const cy = (c: Cell) => oy + c[0] * cell + cell / 2;

  const flashShake = () => {
    setShake(true);
    if (shakeRef.current) window.clearTimeout(shakeRef.current);
    shakeRef.current = window.setTimeout(() => setShake(false), 420);
  };

  const tryStep = (c: Cell) => {
    if (running) return;
    if (isWall(map, c)) {
      setHint("这里过不去");
      flashShake();
      return;
    }
    const idx = path.findIndex((p) => sameCell(p, c));
    if (idx >= 0) {
      setPath(path.slice(0, idx + 1));
      setResult(null);
      setHint("");
      return;
    }
    if (isAdjacent(path[path.length - 1], c)) {
      setPath([...path, c]);
      setResult(null);
      setHint("");
    } else {
      setHint("只能点挨着路线末端、上下左右相邻的格子");
    }
  };

  const onKeyDown = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    const delta = arrowDelta(ev.key);
    if (!delta) return;
    ev.preventDefault();
    const next: Cell = [end[0] + delta[0], end[1] + delta[1]];
    if (next[0] < 0 || next[0] >= map.rows || next[1] < 0 || next[1] >= map.cols) return;
    tryStep(next);
  };

  const finishRun = (plannedPath: Cell[]) => {
    const res = runPlan(map, plannedPath);
    setResult({ ok: res.ok, stars: res.stars, text: res.message });
    if (res.ok) {
      setFailCount(0);
      run.markSolved(level, res.stars, res.stars * 100);
    } else {
      setFailCount((c) => c + 1);
    }
  };

  const startRun = () => {
    if (running || !atGoal || result?.ok) return;
    const planned = path;
    const total = planned.length - 1;
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || total === 0) {
      setWalking(null);
      finishRun(planned);
      return;
    }
    setResult(null);
    setHint("");
    let i = 0;
    setWalking(0);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      i += 1;
      if (i >= total) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setWalking(null);
        finishRun(planned);
      } else {
        setWalking(i);
      }
    }, 120);
  };

  const showShortestPath = () => {
    setShowShortest(true);
    if (shortestRef.current) window.clearTimeout(shortestRef.current);
    shortestRef.current = window.setTimeout(() => setShowShortest(false), 2000);
  };

  const shortest = showShortest ? shortestPath(map) : [];
  const routePoints = path.map((c) => `${cx(c)},${cy(c)}`).join(" ");
  const shortestPoints = shortest.map((c) => `${cx(c)},${cy(c)}`).join(" ");
  const goalBubbleX = Math.min(920 - 128, Math.max(8, cx(map.goal) - 62));
  const goalBubbleY = cy(map.goal) - 46;

  const solvedThisLevel = run.isSolved(level);
  const actionLabel = result?.ok
    ? level < 2
      ? "下一张地图 →"
      : showDiscovery
        ? "已完成 ✓"
        : "收下徽章 ✨"
    : result
      ? "再试一次 →"
      : "运行路线 →";

  const onAction = () => {
    if (result?.ok) {
      if (level < 2) {
        run.setLevel(level + 1);
      } else {
        setShowDiscovery(true);
      }
      return;
    }
    if (result && !result.ok) {
      setResult(null);
      return;
    }
    startRun();
  };

  return (
    <ChallengeFrame gameId="route" level={level} band={band} onLevel={run.setLevel} solvedFlags={run.solvedFlags} aside={
      <TaskAside
        mission={`让配送机器人绕过障碍，在 ${map.battery} 点电量内抵达终点。比较不同路线的成本。`}
        readText={`让配送机器人绕过障碍，在 ${map.battery} 点电量内抵达终点。`}
        steps={["点相邻的格子，把整条路线先规划好", "看看终点旁小芽的估计：至少还要几步", "点「运行路线」，检查电量够不够"]}
        metric={`已选 ${steps} 步 / 电量 ${map.battery}`}
        metricTone={steps > map.battery ? "warn" : ""}
        tip={hintFor(band, "route")}
        band={band}
        extra={
          <>
            {hint ? <FeedbackBox tone="hint">{hint}</FeedbackBox> : null}
            {result ? <FeedbackBox tone={result.ok ? "ok" : "fail"}>{result.text}</FeedbackBox> : null}
            {!result && !atGoal && !running ? <p className="ch-note">路线还没到终点，再走 {leftEstimate} 格。</p> : null}
            {failCount >= 2 && !result?.ok ? (
              <button type="button" className="ch-link-btn" onClick={showShortestPath}>看最短路线</button>
            ) : null}
            {solvedThisLevel && !result ? <p className="ch-note">这一关已经通过，可以再规划一条更短的路线。</p> : null}
            {run.allSolved && (showDiscovery || level === 2) ? <DiscoveryCard gameId="route" /> : null}
              {<ChallengeWhy gameId="route" level={level} show={run.isSolved(level)} />}
          </>
        }
        actionLabel={actionLabel}
        onAction={onAction}
        actionDisabled={running || (result?.ok && level === 2 && showDiscovery) || (!result && !atGoal)}
      />
    }>
      <div className={`ch-boardwrap ${shake ? "shake" : ""}`}>
        <div
          className="ch-board ch-board-route"
          tabIndex={0}
          role="application"
          aria-label="电量配送地图：点击或使用方向键在格子上规划路线"
          onKeyDown={onKeyDown}
        >
          <svg viewBox="0 0 920 430" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`地图 ${map.id}，共 ${map.rows} 行 ${map.cols} 列`}>
            <defs>
              <linearGradient id="routeBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#192d44" />
                <stop offset="1" stopColor="#234857" />
              </linearGradient>
              <pattern id="routeGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V32" fill="none" stroke="#9fd7e6" strokeOpacity=".08" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="920" height="430" rx="22" fill="url(#routeBg)" />
            <rect width="920" height="430" rx="22" fill="url(#routeGrid)" />
            <rect x="24" y="16" width="98" height="28" rx="14" fill="#25455a" />
            <text x="73" y="35" fill="#b9efe2" fontSize="13" fontWeight="700" textAnchor="middle">配送地图</text>
            <rect x="790" y="16" width="106" height="28" rx="14" fill="#25455a" />
            <text x="843" y="35" fill="#ffe0a3" fontSize="13" fontWeight="800" textAnchor="middle">电量 {batteryLeft} / {map.battery}</text>

            {Array.from({ length: map.rows }, (_, r) =>
              Array.from({ length: map.cols }, (_, c) => {
                const cur: Cell = [r, c];
                const wall = isWall(map, cur);
                const plannedIdx = path.findIndex((p) => sameCell(p, cur));
                const onPath = plannedIdx >= 0;
                const walked = onPath && plannedIdx <= shownIndex;
                const fill = wall ? "#516674" : walked ? "#4aa7a0" : onPath ? "#387d7a" : "#326077";
                const x = ox + c * cell + 3;
                const y = oy + r * cell + 3;
                const s = cell - 6;
                return (
                  <g key={cellKey(cur)} onClick={() => tryStep(cur)} style={{ cursor: wall ? "not-allowed" : "pointer" }}>
                    <rect
                      x={x}
                      y={y}
                      width={s}
                      height={s}
                      rx="10"
                      fill={fill}
                      stroke={onPath && !wall ? "#81efd0" : "rgba(255,255,255,.06)"}
                      strokeWidth={onPath ? 2 : 1}
                    />
                    {wall ? (
                      <path
                        d={`M${x + s * 0.18} ${y + s * 0.74} L${x + s * 0.5} ${y + s * 0.26} L${x + s * 0.82} ${y + s * 0.74} Z`}
                        fill="#718693"
                      />
                    ) : null}
                  </g>
                );
              }),
            )}

            {shortest.length > 1 && showShortest ? (
              <polyline points={shortestPoints} fill="none" stroke="#ffd27a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 9" opacity=".95" />
            ) : null}

            {path.length > 1 ? (
              <>
                <polyline points={routePoints} fill="none" stroke="#81efd0" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" opacity={running ? 0.45 : 1} />
                {path.slice(1, -1).map((c) => (
                  <circle key={cellKey(c)} cx={cx(c)} cy={cy(c)} r="4.5" fill="#cbffe8" />
                ))}
              </>
            ) : null}

            {/* 起点小机器人 */}
            <g transform={`translate(${cx(map.start)} ${cy(map.start)})`}>
              <circle r={Math.min(15, cell * 0.24)} fill="#ffd27a" stroke="#b97d2a" strokeWidth="2" />
              <circle cx="-5" cy="-3" r="2.6" fill="#3a2a55" />
              <circle cx="5" cy="-3" r="2.6" fill="#3a2a55" />
              <path d="M-5 5 Q0 9 5 5" fill="none" stroke="#3a2a55" strokeWidth="2" strokeLinecap="round" />
              <path d="M0 -15 L0 -22" stroke="#ffd27a" strokeWidth="3" strokeLinecap="round" />
              <circle cx="0" cy="-25" r="4" fill="#81efd0" />
            </g>

            {/* 终点小旗 */}
            <g transform={`translate(${cx(map.goal)} ${cy(map.goal)})`}>
              <path d="M-6 14 V-16" stroke="#ffe09c" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M-6 -16 L14 -8 L-6 0 Z" fill="#ffcc73" />
            </g>

            {/* 小芽估计气泡 */}
            <g>
              <rect x={goalBubbleX} y={goalBubbleY} width="124" height="26" rx="13" fill="#1b3a4d" stroke="#4f8a99" strokeOpacity=".7" />
              <text x={goalBubbleX + 62} y={goalBubbleY + 18} fill="#cbffe8" fontSize="12.5" fontWeight="700" textAnchor="middle">
                至少还要 {leftEstimate} 步
              </text>
            </g>

            {/* 运行中的机器人 */}
            {running || result?.ok ? (
              <g transform={`translate(${cx(path[shownIndex])} ${cy(path[shownIndex])})`}>
                <circle r={Math.min(14, cell * 0.22)} fill="#81efd0" stroke="#2b6f6a" strokeWidth="2" />
                <circle cx="-4.5" cy="-3" r="2.4" fill="#123a43" />
                <circle cx="4.5" cy="-3" r="2.4" fill="#123a43" />
                <path d="M-4.5 4.5 Q0 8 4.5 4.5" fill="none" stroke="#123a43" strokeWidth="2" strokeLinecap="round" />
              </g>
            ) : null}

            {/* 右侧信息板 */}
            <g>
              <rect x="650" y="70" width="246" height="112" rx="16" fill="rgba(255,255,255,.08)" stroke="rgba(160,220,230,.35)" />
              <text x="668" y="98" fill="#8fcfd6" fontSize="13" fontWeight="700">路线预览</text>
              <text x="668" y="126" fill="#e3fff7" fontSize="17" fontWeight="800">
                {atGoal ? "避开障碍，抵达终点" : `还没到终点 · 还差 ${leftEstimate} 步`}
              </text>
              <text x="668" y="154" fill="#b6dfe6" fontSize="12.5">已选 {steps} 步 · 每走一格消耗 1 电量</text>
              <text x="668" y="172" fill="#b6dfe6" fontSize="12.5">起点在左下，终点在金色小旗</text>
            </g>
            <g>
              <rect x="650" y="200" width="246" height="176" rx="16" fill="rgba(255,255,255,.06)" stroke="rgba(160,220,230,.25)" />
              <text x="668" y="228" fill="#8fcfd6" fontSize="13" fontWeight="700">图例</text>
              <g transform="translate(668 250)">
                <rect width="18" height="18" rx="5" fill="#ffd27a" />
                <text x="28" y="14" fill="#dcf4f8" fontSize="12.5">起点</text>
              </g>
              <g transform="translate(668 280)">
                <rect width="18" height="18" rx="5" fill="#516674" />
                <path d="M4 14 L9 4 L14 14 Z" fill="#718693" />
                <text x="28" y="14" fill="#dcf4f8" fontSize="12.5">障碍（走不过去）</text>
              </g>
              <g transform="translate(668 310)">
                <rect width="18" height="18" rx="5" fill="#387d7a" stroke="#81efd0" strokeWidth="1.5" />
                <text x="28" y="14" fill="#dcf4f8" fontSize="12.5">已规划路线</text>
              </g>
              <text x="668" y="360" fill="#9fd7e6" fontSize="12.5">提示：可以直接用键盘方向键</text>
            </g>
          </svg>
        </div>
      </div>
      <div className="ch-dock">
        <DockCard n={1} title="撤销" subtitle="返回上一格" active={path.length > 1} disabled={running} onClick={() => { if (running || path.length <= 1) return; setPath(path.slice(0, -1)); setResult(null); }} />
        <DockCard n={2} title="清空重来" subtitle="回到起点重新规划" disabled={running} onClick={() => { if (running) return; setPath([map.start]); setResult(null); setHint(""); }} />
        <DockCard
          n={3}
          title="小芽估计"
          subtitle={`至少还要 ${leftEstimate} 步`}
          disabled={running}
          onClick={() => { setHint(`小芽估计：从当前位置到终点至少还要 ${leftEstimate} 步（横着差 + 竖着差）。`); }}
        />
      </div>
    </ChallengeFrame>
  );
}
