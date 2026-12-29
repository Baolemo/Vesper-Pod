import { useEffect, useRef, useState } from "react";
import { ChallengeFrame, ChallengeWhy, DiscoveryCard, DockCard, FeedbackBox, TaskAside } from "../challengeKit";
import { useAgeBand } from "../../lib/useAgeBand";
import { hintFor } from "../../lib/ageBand";
import { useChallengeRun } from "../challengeRun";
import {
  LEVELS,
  LENGTH_OPTIONS,
  MATERIALS,
  MATERIAL_OPTIONS,
  SUPPORT_OPTIONS,
  bridgeCost,
  bridgeFeedback,
  bridgeNeed,
  buildBridgeSentence,
  checkBridge,
  type BridgeCheck,
  type BridgePrompt,
  type Material,
} from "../../lib/bridgeGame";

const CELL_W = 44;
const DECK_TOP = 242;
const DECK_H = 14;

function MiniMascot({ x, y, testing }: { x: number; y: number; testing: boolean }) {
  return (
    <g style={{ transform: `translate(${x}px, ${y}px)`, transition: testing ? "transform 1.1s linear" : "none" }} aria-hidden="true">
      <ellipse cx="0" cy="18" rx="17" ry="4" fill="#1f4a35" opacity=".18" />
      <circle cx="0" cy="0" r="15" fill="#fff6e6" stroke="#f1d9b8" strokeWidth="2" />
      <rect x="-11" y="-8" width="22" height="13" rx="6" fill="#33306b" />
      <circle cx="-5" cy="-2" r="2.4" fill="#8fe4cc" />
      <circle cx="5" cy="-2" r="2.4" fill="#8fe4cc" />
      <path d="M0 -15 q3 -9 11 -11" fill="none" stroke="#43b598" strokeWidth="3" strokeLinecap="round" />
      <path d="M11 -24 q-11 -4 -14 3 q9 5 14 -3z" fill="#8fe4cc" />
    </g>
  );
}

export default function BridgeChallenge() {
  const run = useChallengeRun("bridge");
  const { band } = useAgeBand();
  const level = run.level;
  const lv = LEVELS[level];
  const [length, setLength] = useState(lv.river);
  const [material, setMaterial] = useState<Material>("wood");
  const [supports, setSupports] = useState(1);
  const [openCard, setOpenCard] = useState<"length" | "material" | "supports" | null>("length");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<BridgeCheck | null>(null);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const next = LEVELS[level];
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setLength(next.river);
    setMaterial("wood");
    setSupports(1);
    setOpenCard("length");
    setTesting(false);
    setResult(null);
    setShowDiscovery(false);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [level]);

  const prompt: BridgePrompt = { length, material, supports };
  const cost = bridgeCost(prompt);
  const need = bridgeNeed(prompt);
  const m = MATERIALS[material];
  const overBudget = cost > lv.budget;

  const change = (fn: () => void) => {
    if (testing) return;
    fn();
    setResult(null);
  };

  const startTest = () => {
    if (testing) return;
    const res = checkBridge(prompt, lv);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setResult(null);
    if (reduced) {
      setResult(res);
      if (res.ok) run.markSolved(level, 3, 100);
      return;
    }
    setTesting(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setTesting(false);
      setResult(res);
      if (res.ok) run.markSolved(level, 3, 100);
    }, 1200);
  };

  const onAction = () => {
    if (result?.ok) {
      if (level < 2) {
        run.setLevel(level + 1);
      } else {
        setShowDiscovery(true);
      }
      return;
    }
    startTest();
  };

  const actionLabel = result?.ok ? (level < 2 ? "下一关 →" : showDiscovery ? "已完成 ✓" : "收下徽章 ✨") : "测试桥梁 →";

  const riverSpan = lv.river * CELL_W;
  const bridgeX = 460 - riverSpan / 2;
  const bridgeEnd = 460 + riverSpan / 2;
  const deckLen = length * CELL_W;
  const deckBottom = DECK_TOP + DECK_H;

  const mascotStartX = bridgeX + 18;
  const mascotEndX = Math.min(bridgeX + deckLen, bridgeEnd) - 18;
  const mascotX = testing || result?.ok ? mascotEndX : mascotStartX;
  const mascotY = DECK_TOP - 22 + (result?.reason === "collapse" ? 10 : 0);

  return (
    <ChallengeFrame
      gameId="bridge"
      level={level}
      band={band}
      onLevel={run.setLevel}
      solvedFlags={run.solvedFlags}
      aside={
        <TaskAside
          mission={`河宽 ${lv.river} 格。用有限材料给小芽下达造桥要求，让桥能跨河并承重。`}
          readText={`河宽 ${lv.river} 格。请给小芽下达造桥要求：桥面长度、材料、支撑数量。`}
          steps={["选好桥面长度、材料和支撑", "读一读小芽照字面会造的桥", "点「测试桥梁」，看失败原因再修改"]}
          metric={`材料预算 ${cost} / ${lv.budget}`}
          metricTone={overBudget ? "warn" : ""}
          tip={hintFor(band, "bridge")}
        band={band}
          extra={
            <>
              <div className="ch-prompt-preview">
                <small>小芽会照这句话造桥</small>
                <b>{buildBridgeSentence(prompt)}</b>
              </div>
              {result ? (
                <FeedbackBox tone={result.ok ? "ok" : "fail"}>{bridgeFeedback(prompt, lv)}</FeedbackBox>
              ) : (
                <p className="ch-note">需要至少 {need} 个支撑，材料预算花 {cost} / {lv.budget}。</p>
              )}
              {run.allSolved && (showDiscovery || level === 2) ? <DiscoveryCard gameId="bridge" /> : null}
              {<ChallengeWhy gameId="bridge" level={level} show={run.isSolved(level)} />}
            </>
          }
          actionLabel={actionLabel}
          onAction={onAction}
          actionDisabled={testing || (result?.ok && level === 2 && showDiscovery)}
        />
      }
    >
      <div className="ch-boardwrap">
        <div className="ch-board">
          <svg viewBox="0 0 920 430" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`造桥棋盘：河宽 ${lv.river} 格`}>
            <defs>
              <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#cfeaf6" />
                <stop offset="1" stopColor="#f5f1e8" />
              </linearGradient>
              <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#69b6d4" />
                <stop offset="1" stopColor="#3d84a8" />
              </linearGradient>
              <pattern id="bridgeGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M28 0H0V28" fill="none" stroke="#b7d4e2" strokeOpacity=".5" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="920" height="430" rx="22" fill="url(#skyGrad)" />
            <rect width="920" height="430" rx="22" fill="url(#bridgeGrid)" />

            {/* 河水与波纹 */}
            <rect x="0" y={DECK_TOP + 4} width="920" height={430 - DECK_TOP - 4} fill="url(#waterGrad)" />
            {[0, 1, 2, 3].map((i) => (
              <path
                key={i}
                d={`M0 ${DECK_TOP + 40 + i * 34} Q 60 ${DECK_TOP + 28 + i * 34} 120 ${DECK_TOP + 40 + i * 34} T 240 ${DECK_TOP + 40 + i * 34} T 360 ${DECK_TOP + 40 + i * 34} T 480 ${DECK_TOP + 40 + i * 34} T 600 ${DECK_TOP + 40 + i * 34} T 720 ${DECK_TOP + 40 + i * 34} T 840 ${DECK_TOP + 40 + i * 34} T 960 ${DECK_TOP + 40 + i * 34}`}
                fill="none"
                stroke="#bfe6f2"
                strokeOpacity=".55"
                strokeWidth="4"
                strokeLinecap="round"
              />
            ))}

            {/* 左右河岸 */}
            <rect x="0" y={DECK_TOP + 2} width={bridgeX} height={430 - DECK_TOP - 2} fill="#8fca8f" />
            <rect x="0" y={DECK_TOP + 2} width={bridgeX} height="10" rx="5" fill="#6cb370" />
            <rect x={bridgeEnd} y={DECK_TOP + 2} width={920 - bridgeEnd} height={430 - DECK_TOP - 2} fill="#8fca8f" />
            <rect x={bridgeEnd} y={DECK_TOP + 2} width={920 - bridgeEnd} height="10" rx="5" fill="#6cb370" />

            {/* 桥面 */}
            <g
              style={{
                transform: result?.reason === "collapse" ? "translateY(12px) rotate(2.5deg)" : "none",
                transformOrigin: `${bridgeX}px ${DECK_TOP}px`,
                transition: "transform .45s ease",
              }}
            >
              {Array.from({ length }, (_, i) => (
                <g key={i}>
                  <rect x={bridgeX + i * CELL_W} y={DECK_TOP - 6} width={CELL_W - 2} height={DECK_H} rx="3" fill={material === "wood" ? "#f6c378" : "#c9c6cc"} />
                  <rect x={bridgeX + i * CELL_W} y={DECK_TOP - 6} width={CELL_W - 2} height="4" rx="2" fill={material === "wood" ? "#fbe0b3" : "#e4e1e6"} />
                  <rect x={bridgeX + i * CELL_W} y={DECK_TOP + 4} width={CELL_W - 2} height="4" rx="2" fill={material === "wood" ? "#98653d" : "#8b8794"} />
                </g>
              ))}

              {/* X 形桥墩 */}
              {Array.from({ length: supports }, (_, i) => {
                const px = bridgeX + ((i + 1) * deckLen) / (supports + 1);
                return (
                  <g key={i} stroke={material === "wood" ? "#8a5a3a" : "#77737f"} strokeWidth="5" strokeLinecap="round">
                    <line x1={px - 12} y1={deckBottom} x2={px + 12} y2={deckBottom + 46} />
                    <line x1={px + 12} y1={deckBottom} x2={px - 12} y2={deckBottom + 46} />
                  </g>
                );
              })}
            </g>

            {/* 小芽 */}
            <MiniMascot x={mascotX} y={mascotY} testing={testing} />

            {/* 气泡 */}
            {result?.reason === "collapse" ? (
              <g>
                <circle cx={mascotX + 26} cy={mascotY - 30} r="16" fill="#fff" stroke="#dfd1bc" />
                <text x={mascotX + 26} y={mascotY - 24} fontSize="17" fontWeight="800" textAnchor="middle" fill="#a1432f">?</text>
              </g>
            ) : null}
            {result?.reason === "overBudget" ? (
              <g transform="translate(710 28)">
                <rect width="180" height="40" rx="12" fill="#fdeae5" stroke="#f1b8aa" />
                <text x="90" y="26" textAnchor="middle" fontSize="15" fontWeight="800" fill="#a1432f">超支 {result.over}</text>
              </g>
            ) : null}
            {result?.ok ? (
              <g transform={`translate(${mascotX} ${mascotY - 36})`}>
                <circle r="14" fill="#e4f1e5" stroke="#275a4b" strokeWidth="2" />
                <path d="M-6 0 L-1 6 L8 -6" fill="none" stroke="#275a4b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ) : null}

            {/* 顶部信息胶囊 */}
            <rect x="24" y="16" width="132" height="28" rx="14" fill="#ffffff" opacity=".85" />
            <text x="90" y="35" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4c5c6a">河宽 {lv.river} 格 · 预算 {lv.budget}</text>
            <rect x={920 - 24 - 168} y="16" width="168" height="28" rx="14" fill="#ffffff" opacity=".85" />
            <text x={920 - 24 - 84} y="35" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4c5c6a">
              桥长 {length} 格 · {m.name} · {supports} 个支撑
            </text>
          </svg>
        </div>
      </div>
      <div className="ch-dock">
        <DockCard
          n={1}
          title="桥面长度"
          subtitle={`${length} 格`}
          active={openCard === "length"}
          onClick={() => setOpenCard(openCard === "length" ? null : "length")}
        >
          {openCard === "length" ? (
            <div className="ch-opts">
              {LENGTH_OPTIONS.map((n) => (
                <button key={n} type="button" className={`ch-opt ${length === n ? "on" : ""}`} aria-pressed={length === n} disabled={testing} onClick={() => change(() => setLength(n))}>
                  {n} 格
                </button>
              ))}
            </div>
          ) : null}
        </DockCard>
        <DockCard
          n={2}
          title={`材料：${m.name}`}
          subtitle={`每格 ${m.costPerCell} · 每 ${m.freeSpan} 格 1 支撑`}
          active={openCard === "material"}
          onClick={() => setOpenCard(openCard === "material" ? null : "material")}
        >
          {openCard === "material" ? (
            <div className="ch-opts">
              {MATERIAL_OPTIONS.map((mat) => (
                <button key={mat} type="button" className={`ch-opt ${material === mat ? "on" : ""}`} aria-pressed={material === mat} disabled={testing} onClick={() => change(() => setMaterial(mat))}>
                  {MATERIALS[mat].name}
                </button>
              ))}
            </div>
          ) : null}
        </DockCard>
        <DockCard
          n={3}
          title={`支撑：${supports} 个`}
          subtitle={`至少需要 ${need} 个 · 每个 1`}
          active={openCard === "supports"}
          onClick={() => setOpenCard(openCard === "supports" ? null : "supports")}
        >
          {openCard === "supports" ? (
            <div className="ch-opts">
              {SUPPORT_OPTIONS.map((n) => (
                <button key={n} type="button" className={`ch-opt ${supports === n ? "on" : ""}`} aria-pressed={supports === n} disabled={testing} onClick={() => change(() => setSupports(n))}>
                  {n} 个
                </button>
              ))}
            </div>
          ) : null}
        </DockCard>
      </div>
    </ChallengeFrame>
  );
}
