import { useEffect, useRef, useState } from "react";
import { ChallengeFrame, ChallengeWhy, DiscoveryCard, DockCard, FeedbackBox, TaskAside } from "../challengeKit";
import { useAgeBand } from "../../lib/useAgeBand";
import { hintFor } from "../../lib/ageBand";
import { useChallengeRun } from "../challengeRun";
import {
  COLOR_INFO,
  LEVELS,
  TEST_CREATURES,
  cloneSamples,
  cycleLabel,
  resultHint,
  scoreLevel,
  setSampleLabel,
  type Antenna,
  type Color,
  type Sample,
  type ScoreDetail,
} from "../../lib/trainingGame";

function Alien({ color, antenna, x, y, scale = 0.8 }: { color: Color; antenna: Antenna; x: number; y: number; scale?: number }) {
  const c = COLOR_INFO[color];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} aria-hidden="true">
      <ellipse cx="0" cy="64" rx="49" ry="10" fill="#07172c" opacity=".24" />
      {antenna === 1 ? (
        <>
          <path d="M0 -28 Q-5 -48 3 -55" fill="none" stroke={c.deep} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="3" cy="-57" r="7" fill={c.fill} />
        </>
      ) : (
        <>
          <path d="M-19 -28 Q-24 -48 -16 -55" fill="none" stroke={c.deep} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="-16" cy="-57" r="7" fill={c.fill} />
          <path d="M19 -28 Q14 -48 22 -55" fill="none" stroke={c.deep} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="22" cy="-57" r="7" fill={c.fill} />
        </>
      )}
      <rect x="-28" y="26" width="56" height="30" rx="14" fill={c.deep} />
      <rect x="-31" y="47" width="22" height="15" rx="7" fill={c.fill} />
      <rect x="9" y="47" width="22" height="15" rx="7" fill={c.fill} />
      <rect x="-48" y="-18" width="96" height="58" rx="25" fill={c.fill} />
      <rect x="-41" y="-25" width="82" height="62" rx="29" fill={c.fill} />
      <rect x="-31" y="-12" width="62" height="34" rx="15" fill="#213454" />
      <circle cx="-14" cy="4" r="7" fill="#a9f7e2" />
      <circle cx="14" cy="4" r="7" fill="#a9f7e2" />
      <circle cx="-16" cy="2" r="2" fill="white" />
      <circle cx="12" cy="2" r="2" fill="white" />
      <path d="M-7 17 Q0 23 7 17" fill="none" stroke="#a9f7e2" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-27 -16 Q-17 -24 -4 -22" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity=".45" />
    </g>
  );
}

const sampleName = (s: Sample) => `${COLOR_INFO[s.color].name}${s.antenna === 1 ? "单" : "双"}天线`;

export default function TrainingChallenge() {
  const run = useChallengeRun("training");
  const { band } = useAgeBand();
  const level = run.level;
  const levelDef = LEVELS[level];
  const [samples, setSamples] = useState<Sample[]>(() => cloneSamples(levelDef.samples));
  const [phase, setPhase] = useState<"edit" | "testing" | "done">("edit");
  const [results, setResults] = useState<{ correct: number; detail: ScoreDetail[] } | null>(null);
  const [reveal, setReveal] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const def = LEVELS[level];
    if (timerRef.current) window.clearInterval(timerRef.current);
    setSamples(cloneSamples(def.samples));
    setPhase("edit");
    setResults(null);
    setReveal(0);
    setFocus(null);
    setShowDiscovery(false);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [level]);

  const pocket = samples.filter((s) => s.label === "泡泡族");
  const sparkle = samples.filter((s) => s.label === "闪闪族");
  const loose = samples.filter((s) => s.label === null);

  const cycle = (id: string) => {
    if (phase === "testing") return;
    const cur = samples.find((s) => s.id === id);
    if (!cur) return;
    setSamples((old) => setSampleLabel(old, id, cycleLabel(cur.label)));
    setResults(null);
    setReveal(0);
    setPhase("edit");
  };

  const startTrain = () => {
    if (phase === "testing") return;
    const res = scoreLevel(levelDef, samples);
    setResults(res);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setReveal(6);
      setPhase("done");
      if (res.correct === 6) run.markSolved(level, 3, 100);
      return;
    }
    setReveal(0);
    setPhase("testing");
    let i = 0;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      i += 1;
      setReveal(i);
      if (i >= 6) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setPhase("done");
        if (res.correct === 6) run.markSolved(level, 3, 100);
      }
    }, 520);
  };

  const solvedAll = phase === "done" && results?.correct === 6;
  const shownIdx = phase === "edit" ? 0 : Math.min(Math.max(reveal - 1, 0), 5);
  const shownCreature = TEST_CREATURES[shownIdx];
  const shownDetail = results?.detail[shownIdx];
  const correctSoFar = results ? results.detail.slice(0, phase === "edit" ? 0 : reveal).filter((d) => d.ok).length : 0;

  const onAction = () => {
    if (phase === "testing") return;
    if (solvedAll) {
      if (level < 2) {
        run.setLevel(level + 1);
      } else {
        setShowDiscovery(true);
      }
      return;
    }
    if (phase === "done") {
      setResults(null);
      setReveal(0);
      setPhase("edit");
      return;
    }
    startTrain();
  };

  const actionLabel = phase === "testing" ? "训练中…" : solvedAll ? (level < 2 ? "下一关 →" : showDiscovery ? "已完成 ✓" : "收下徽章 ✨") : phase === "done" ? "再测一次 →" : "开始训练 →";

  const hint = phase === "done" && results ? resultHint(levelDef, samples, results) : "";

  const renderSlot = (sample: Sample | null, x: number, panel: "泡泡族" | "闪闪族") => {
    if (!sample) {
      return (
        <g key={`${panel}-${x}`}>
          <rect x={x} y="118" width="110" height="150" rx="15" fill="#14304a" stroke="#3e6880" strokeDasharray="6 6" />
          <text x={x + 55} y="195" textAnchor="middle" fill="#6f95ab" fontSize="26" fontWeight="800">+</text>
        </g>
      );
    }
    const dim = phase === "testing";
    const lit = focus === sample.id || (focus === "loose" && sample.label === null);
    return (
      <g
        key={sample.id}
        className="ch-sample"
        role="button"
        tabIndex={0}
        aria-label={`样本 ${sampleName(sample)}，当前标签 ${sample.label ?? "未贴标签"}，点击切换标签`}
        onClick={() => cycle(sample.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            cycle(sample.id);
          }
        }}
        style={{ cursor: dim ? "default" : "pointer", opacity: dim ? 0.75 : 1 }}
      >
        <rect x={x} y="118" width="110" height="150" rx="15" fill={lit ? "#274b6b" : "#173349"} stroke={lit ? "#ffd27a" : "transparent"} strokeWidth={lit ? 2.5 : 0} />
        <Alien color={sample.color} antenna={sample.antenna} x={x + 55} y={182} scale={0.62} />
        <text x={x + 55} y="246" textAnchor="middle" fill="#c5e7ec" fontSize="11" fontWeight="700">{sampleName(sample)}</text>
        <text x={x + 55} y="262" textAnchor="middle" fill={sample.label === "泡泡族" ? "#7cf0d0" : "#ffc987"} fontSize="11" fontWeight="800">
          {sample.label ?? ""}
        </text>
      </g>
    );
  };

  return (
    <ChallengeFrame
      gameId="training"
      level={level}
      band={band}
      onLevel={run.setLevel}
      solvedFlags={run.solvedFlags}
      aside={
        <TaskAside
          mission="让小芽认出两类外星生物。给训练样本贴好标签，看看它能不能认出没见过的新颜色组合。"
          readText="让小芽认出两类外星生物。给训练样本贴好标签，看看它能不能认出没见过的新颜色组合。"
          steps={["点击样本卡，给它贴对家族标签", "点「开始训练」，看小芽怎么猜测试样本", "补充或改正样本，再测一次"]}
          metric={`测试识别 ${correctSoFar} / 6`}
          tip={hintFor(band, "training")}
        band={band}
          extra={
            <>
              {hint ? <FeedbackBox tone={solvedAll ? "ok" : "hint"}>{hint}</FeedbackBox> : null}
              {phase === "edit" ? <p className="ch-note">点一下样本卡会在「泡泡族 → 闪闪族 → 不贴标签」之间循环。</p> : null}
              {run.allSolved && (showDiscovery || level === 2) ? <DiscoveryCard gameId="training" /> : null}
              {<ChallengeWhy gameId="training" level={level} show={run.isSolved(level)} />}
            </>
          }
          actionLabel={actionLabel}
          onAction={onAction}
          actionDisabled={phase === "testing" || (solvedAll && level === 2 && showDiscovery)}
        />
      }
    >
      <div className="ch-boardwrap">
        <div className="ch-board">
          <svg viewBox="0 0 920 430" preserveAspectRatio="xMidYMid meet" role="img" aria-label="外星生物训练站棋盘">
            <defs>
              <linearGradient id="trBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#152b47" />
                <stop offset="1" stopColor="#214a5a" />
              </linearGradient>
              <linearGradient id="trGlass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" stopOpacity=".16" />
                <stop offset="1" stopColor="#ffffff" stopOpacity=".035" />
              </linearGradient>
              <pattern id="trGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V32" fill="none" stroke="#a2f0eb" strokeOpacity=".09" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="920" height="430" rx="22" fill="url(#trBg)" />
            <rect width="920" height="430" rx="22" fill="url(#trGrid)" />

            <rect x="23" y="18" width="104" height="28" rx="14" fill="#284961" />
            <text x="75" y="37" fill="#b7f4df" fontSize="13" fontWeight="700" textAnchor="middle">训练样本舱</text>
            <rect x="137" y="18" width="70" height="28" rx="14" fill="#284961" />
            <text x="172" y="37" fill="#b7f4df" fontSize="13" fontWeight="700" textAnchor="middle">测试区</text>

            {/* 泡泡族面板 */}
            <rect x="25" y="64" width="282" height="250" rx="20" fill="url(#trGlass)" stroke="#78a4b4" strokeOpacity=".4" />
            <text x="41" y="96" fill="#73e1c5" fontSize="18" fontWeight="700">泡泡族</text>
            {renderSlot(pocket[0] ?? null, 44, "泡泡族")}
            {renderSlot(pocket[1] ?? null, 179, "泡泡族")}

            {/* 闪闪族面板 */}
            <rect x="325" y="64" width="282" height="250" rx="20" fill="url(#trGlass)" stroke="#78a4b4" strokeOpacity=".4" />
            <text x="341" y="96" fill="#ffc987" fontSize="18" fontWeight="700">闪闪族</text>
            {renderSlot(sparkle[0] ?? null, 344, "闪闪族")}
            {renderSlot(sparkle[1] ?? null, 479, "闪闪族")}

            {/* 箭头 */}
            <path d="M616 190 H638" fill="none" stroke="#90dfcf" strokeWidth="3" strokeLinecap="round" />
            <path d="M630 182 l9 8 -9 8" fill="none" stroke="#90dfcf" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

            {/* 待贴样本托盘 */}
            <rect x="25" y="322" width="582" height="82" rx="14" fill="#14314a" stroke="#3e6880" strokeOpacity=".6" />
            <text x="40" y="340" fill="#9fd0d6" fontSize="11.5" fontWeight="700">待贴样本 · 点一下贴标签</text>
            {loose.length === 0 ? (
              <text x="40" y="372" fill="#6f95ab" fontSize="12.5">所有样本都贴好标签啦，点「开始训练」看看小芽的猜测。</text>
            ) : (
              loose.map((s, i) => (
                <g
                  key={s.id}
                  className="ch-sample"
                  role="button"
                  tabIndex={0}
                  aria-label={`待贴样本 ${sampleName(s)}，点击贴标签`}
                  onClick={() => cycle(s.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      cycle(s.id);
                    }
                  }}
                  style={{ cursor: phase === "testing" ? "default" : "pointer", opacity: phase === "testing" ? 0.75 : 1 }}
                >
                  <rect x={40 + i * 140} y="348" width="130" height="44" rx="11" fill={focus === "loose" ? "#274b6b" : "#1c3d57"} stroke={focus === "loose" ? "#ffd27a" : "#3e6880"} />
                  <Alien color={s.color} antenna={s.antenna} x={62 + i * 140} y={368} scale={0.24} />
                  <text x={84 + i * 140} y="366" fill="#dff6f4" fontSize="11.5" fontWeight="700">{sampleName(s)}</text>
                  <text x={84 + i * 140} y="382" fill="#9fd0d6" fontSize="10.5">点我贴标签</text>
                </g>
              ))
            )}

            {/* 测试区 */}
            <rect x="651" y="64" width="244" height="250" rx="20" fill="#102c43" stroke="#76c8ba" strokeOpacity=".6" />
            <text x="671" y="96" fill="#a5efdc" fontSize="16" fontWeight="700">未见过的测试样本</text>
            <Alien color={shownCreature.color} antenna={shownCreature.antenna} x={773} y={185} scale={0.8} />
            <rect x="670" y="252" width="207" height="50" rx="13" fill="#284b59" />
            <text x="684" y="272" fill="#b1dacf" fontSize="11.5" fontWeight="600">模型猜测</text>
            <text x="684" y="294" fill="#b3f5df" fontSize="18" fontWeight="800">
              {phase === "edit" ? "等待训练" : shownDetail ? (shownDetail.guess.label === "不确定" ? "猜不出" : shownDetail.guess.label) : "…"}
            </text>
            {phase !== "edit" && shownDetail ? (
              <g transform={`translate(${866} 92)`}>
                <circle r="13" fill={shownDetail.ok ? "#7cf0d0" : "#ff8b73"} />
                <path d={shownDetail.ok ? "M-5 0 L-1 4 L6 -5" : "M-5 -5 L5 5 M5 -5 L-5 5"} fill="none" stroke="#0f2438" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ) : null}

            {/* 6 个进度圆点 */}
            {TEST_CREATURES.map((c, i) => {
              const revealed = phase !== "edit" && i < (phase === "done" ? 6 : reveal);
              const ok = revealed && results ? results.detail[i].ok : false;
              return (
                <circle
                  key={c.id}
                  cx={671 + i * 32}
                  cy="415"
                  r="7"
                  fill={revealed ? (ok ? "#7cf0d0" : "#ff8b73") : "#2c4a5e"}
                  stroke="#1d3a4f"
                  strokeWidth="1.5"
                />
              );
            })}
            <text x="860" y="419" fill="#9fd0d6" fontSize="11" fontWeight="700">
              {phase === "done" && results ? `${results.correct} / 6` : ""}
            </text>
          </svg>
        </div>
      </div>
      <div className="ch-dock">
        <DockCard n={1} title="样本 A" subtitle="蓝色 · 单天线" active={focus === "blue1"} onClick={() => setFocus(focus === "blue1" ? null : "blue1")} />
        <DockCard n={2} title="样本 B" subtitle="橙色 · 双天线" active={focus === "orange2"} onClick={() => setFocus(focus === "orange2" ? null : "orange2")} />
        <DockCard n={3} title="补充样本" subtitle="改变颜色和天线组合" active={focus === "loose"} onClick={() => setFocus(focus === "loose" ? null : "loose")} />
      </div>
    </ChallengeFrame>
  );
}
