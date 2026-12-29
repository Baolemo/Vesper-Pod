import { useEffect, useState } from "react";
import { ChallengeFrame, ChallengeWhy, DiscoveryCard, DockCard, FeedbackBox, TaskAside } from "../challengeKit";
import { useAgeBand } from "../../lib/useAgeBand";
import { hintFor } from "../../lib/ageBand";
import { useChallengeRun } from "../challengeRun";
import {
  EXPLANATIONS,
  INITIAL,
  OPTION_IDS,
  OPTION_META,
  evaluate,
  gapPercent,
  isFair,
  type ExplanationId,
  type OptionId,
  type Outcome,
} from "../../lib/fairnessGame";

function RobotPanel({
  x,
  title,
  color,
  count,
  samples,
  maxSamples,
}: {
  x: number;
  title: string;
  color: string;
  count: number;
  samples: number;
  maxSamples: number;
}) {
  const percent = count * 10;
  return (
    <g>
      <rect x={x} y="64" width="410" height="308" rx="20" fill="rgba(255,255,255,.08)" stroke="rgba(160,200,240,.35)" />
      <text x={x + 24} y="100" fill={color} fontSize="18" fontWeight="800">{title}</text>
      <text x={x + 24} y="162" fill={color} fontSize="48" fontWeight="850">{percent}%</text>
      <rect x={x + 24} y="180" width="362" height="12" rx="6" fill="#1d3047" />
      <rect x={x + 24} y="180" width={(362 * count) / 10} height="12" rx="6" fill={color} />
      <text x={x + 24} y="220" fill="#dceaf7" fontSize="13" fontWeight="700">测试结果 {count} / 10</text>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={x + 24 + i * 35} y="232" width="26" height="26" rx="6" fill={i < count ? color : "#566478"} />
      ))}
      <text x={x + 24} y="292" fill="#dceaf7" fontSize="13" fontWeight="700">每格代表一次测试</text>
      <text x={x + 24} y="322" fill="#dceaf7" fontSize="13" fontWeight="700">训练样本：{samples} 块</text>
      {Array.from({ length: 40 }, (_, i) => {
        const col = i % 20;
        const row = Math.floor(i / 20);
        return <rect key={i} x={x + 24 + col * 18} y={332 + row * 16} width="14" height="12" rx="3" fill={i < samples ? color : "#3f4d66"} opacity={samples > 20 && i >= 20 ? 0.9 : 1} />;
      })}
      <text x={x + 24 + 362} y="322" fill="#9fb4c8" fontSize="11" textAnchor="end">共 {maxSamples} 块位置</text>
    </g>
  );
}

export default function FairnessChallenge() {
  const run = useChallengeRun("fairness");
  const { band } = useAgeBand();
  const level = run.level;
  const [option, setOption] = useState<OptionId | null>(null);
  const [outcome, setOutcome] = useState<Outcome>(INITIAL);
  const [tested, setTested] = useState(false);
  const [explanation, setExplanation] = useState<ExplanationId | null>(null);
  const [feedback, setFeedback] = useState("");
  const [solvedRound, setSolvedRound] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);

  useEffect(() => {
    setOption(null);
    setOutcome(INITIAL);
    setTested(false);
    setExplanation(null);
    setFeedback("");
    setSolvedRound(false);
    setShowDiscovery(false);
  }, [level]);

  const percent = gapPercent(outcome);
  const fair = isFair(outcome);

  const pickOption = (id: OptionId) => {
    if (solvedRound) return;
    setOption(id);
    setTested(false);
    setExplanation(null);
    setFeedback("");
  };

  const runTest = () => {
    if (!option) return;
    const ev = evaluate(option, null);
    setOutcome(ev.outcome);
    setTested(true);
    setExplanation(null);
    setFeedback("");
    setSolvedRound(false);
  };

  const chooseExplanation = (id: ExplanationId) => {
    if (!tested || !option || solvedRound) return;
    const ev = evaluate(option, id);
    setExplanation(id);
    setFeedback(ev.feedback);
    if (ev.solved) {
      setSolvedRound(true);
      run.markAllSolved(3, 100);
    }
  };

  const resetRound = () => {
    if (solvedRound) return;
    setOption(null);
    setOutcome(INITIAL);
    setTested(false);
    setExplanation(null);
    setFeedback("");
  };

  const onAction = () => {
    if (solvedRound) {
      setShowDiscovery(true);
      return;
    }
    if (!tested) {
      runTest();
      return;
    }
    if (option) runTest();
  };

  const actionLabel = solvedRound ? (showDiscovery ? "已完成 ✓" : "收下徽章 ✨") : "重新测试 →";

  return (
    <ChallengeFrame
      gameId="fairness"
      level={level}
      band={band}
      onLevel={run.setLevel}
      solvedFlags={run.solvedFlags}
      aside={
        <TaskAside
          mission="看两组机器人的正确率，选择补充样本的方案，再解释为什么它们的正确率不一样。"
          readText="看两组机器人的正确率，选择补充样本的方案，再解释为什么它们的正确率不一样。"
          steps={["看看两组正确率差多少", "选一个补充样本方案，再点「重新测试」", "选一选：为什么两组正确率不一样？"]}
          metric={`正确率差距 ${percent} 个百分点`}
          metricTone={fair ? "" : "warn"}
          tip={hintFor(band, "fairness")}
        band={band}
          extra={
            <>
              {tested && outcome.note ? <FeedbackBox tone="hint">{outcome.note}</FeedbackBox> : null}
              {tested ? (
                <div className="ch-explain">
                  <p className="ch-explain-q">为什么两组机器人的正确率不一样？</p>
                  {EXPLANATIONS.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={`ch-opt-line ${explanation === e.id ? "on" : ""}`}
                      aria-pressed={explanation === e.id}
                      disabled={solvedRound}
                      onClick={() => chooseExplanation(e.id)}
                    >
                      <b>{e.id}</b>
                      <span>{e.text}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              {feedback ? <FeedbackBox tone={solvedRound ? "ok" : "hint"}>{feedback}</FeedbackBox> : null}
              {tested && !solvedRound ? <button type="button" className="ch-link-btn" onClick={resetRound}>重来一次</button> : null}
              {run.allSolved && showDiscovery ? <DiscoveryCard gameId="fairness" /> : null}
              {<ChallengeWhy gameId="fairness" level={level} show={run.isSolved(level)} />}
            </>
          }
          actionLabel={actionLabel}
          onAction={onAction}
          actionDisabled={(!option && !solvedRound) || (solvedRound && showDiscovery)}
        />
      }
    >
      <div className="ch-boardwrap">
        <div className="ch-board">
          <svg viewBox="0 0 920 430" preserveAspectRatio="xMidYMid meet" role="img" aria-label="公平测试实验室棋盘：两组机器人测试结果">
            <defs>
              <linearGradient id="fairBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#24324d" />
                <stop offset="1" stopColor="#364f68" />
              </linearGradient>
              <pattern id="fairGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V32" fill="none" stroke="#c6e2ff" strokeOpacity=".06" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="920" height="430" rx="22" fill="url(#fairBg)" />
            <rect width="920" height="430" rx="22" fill="url(#fairGrid)" />
            <rect x="24" y="16" width="92" height="28" rx="14" fill="#2c4463" />
            <text x="70" y="35" fill="#cfe6fb" fontSize="13" fontWeight="700" textAnchor="middle">测试结果</text>

            <RobotPanel x={24} title="蓝色机器人" color="#74b8ff" count={outcome.blue} samples={outcome.samples[0]} maxSamples={40} />
            <RobotPanel x={486} title="橙色机器人" color="#ffbd79" count={outcome.orange} samples={outcome.samples[1]} maxSamples={40} />

            <g>
              <rect x="250" y="386" width="420" height="32" rx="16" fill={fair ? "#275a4b" : "#1d3047"} stroke={fair ? "#8fe4cc" : "#4f6a86"} />
              <text x="460" y="407" fill={fair ? "#e4f1e5" : "#ffe0a3"} fontSize="14" fontWeight="800" textAnchor="middle">
                {fair ? `差距 ${percent} 个百分点 · 公平多了` : `正确率差距 ${percent} 个百分点`}
              </text>
            </g>
          </svg>
        </div>
      </div>
      <div className="ch-dock">
        {OPTION_IDS.map((id, i) => (
          <DockCard
            key={id}
            n={i + 1}
            title={OPTION_META[id].title}
            subtitle={OPTION_META[id].subtitle}
            active={option === id}
            disabled={solvedRound}
            onClick={() => pickOption(id)}
          />
        ))}
      </div>
    </ChallengeFrame>
  );
}
