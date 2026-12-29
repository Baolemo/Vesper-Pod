import { useEffect, useState } from "react";
import { ChallengeFrame, ChallengeWhy, DiscoveryCard, DockCard, FeedbackBox, TaskAside } from "../challengeKit";
import { useAgeBand } from "../../lib/useAgeBand";
import { hintFor } from "../../lib/ageBand";
import { useChallengeRun } from "../challengeRun";
import { STORY_LEVELS, applyCards, checkStory, type Frame, type Hero, type TimeWord } from "../../lib/storyGame";

const SKY: Record<TimeWord, string> = { 早晨: "#8ac8dc", 中午: "#b2a7db", 傍晚: "#edb781", 深夜: "#3b3f78" };

function HeroArt({ hero, x, y }: { hero: Hero; x: number; y: number }) {
  if (hero === "小兔") {
    return (
      <g transform={`translate(${x} ${y})`} aria-hidden="true">
        <ellipse cx="0" cy="42" rx="22" ry="5" fill="#1f4a35" opacity=".2" />
        <ellipse cx="-12" cy="-24" rx="7" ry="20" fill="#fff6ee" stroke="#e6d6c8" strokeWidth="1.5" />
        <ellipse cx="12" cy="-24" rx="7" ry="20" fill="#fff6ee" stroke="#e6d6c8" strokeWidth="1.5" />
        <ellipse cx="-12" cy="-24" rx="3" ry="12" fill="#f6b9b9" />
        <ellipse cx="12" cy="-24" rx="3" ry="12" fill="#f6b9b9" />
        <circle cx="0" cy="4" r="23" fill="#fff6ee" stroke="#e6d6c8" strokeWidth="1.5" />
        <circle cx="-9" cy="2" r="3" fill="#3a2a55" />
        <circle cx="9" cy="2" r="3" fill="#3a2a55" />
        <path d="M-5 11 Q0 15 5 11" fill="none" stroke="#a3554b" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="0" cy="30" rx="15" ry="13" fill="#fff6ee" stroke="#e6d6c8" strokeWidth="1.5" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <ellipse cx="0" cy="42" rx="24" ry="5" fill="#1f4a35" opacity=".2" />
      <rect x="-13" y="18" width="10" height="20" rx="5" fill="#e8a548" />
      <rect x="3" y="18" width="10" height="20" rx="5" fill="#e8a548" />
      <rect x="-18" y="-4" width="36" height="30" rx="13" fill="#f7c36b" />
      <rect x="-20" y="-28" width="40" height="32" rx="14" fill="#fff6e6" stroke="#f1d9b8" strokeWidth="1.5" />
      <rect x="-14" y="-22" width="28" height="20" rx="9" fill="#33306b" />
      <circle cx="-6" cy="-12" r="3.2" fill="#8fe4cc" />
      <circle cx="6" cy="-12" r="3.2" fill="#8fe4cc" />
      <path d="M0 -28 q1 -8 7 -12" fill="none" stroke="#43b598" strokeWidth="3" strokeLinecap="round" />
      <path d="M7 -40 q-9 -4 -12 2 q7 4 12 -2z" fill="#63cfb4" />
    </g>
  );
}

function StoryScene({ frame, index }: { frame: Frame; index: number }) {
  const sky = SKY[frame.time];
  return (
    <>
      <rect x="14" y="14" width="248" height="190" rx="12" fill={sky} />
      {frame.time === "深夜" ? (
        <path d="M212 30 A19 19 0 1 0 236 58 A16 16 0 0 1 212 30" fill="#fff0b1" />
      ) : (
        <circle cx="214" cy="48" r="17" fill={frame.time === "傍晚" ? "#ffd08a" : "#ffe29c"} />
      )}
      <path d="M14 150 Q70 108 132 148 T262 136 V204 H14 Z" fill="#79ad87" />
      <path d="M14 174 Q92 136 162 172 T262 162 V204 H14 Z" fill="#518d74" />

      {frame.action === "出发" ? (
        <g transform="translate(34 108)">
          <rect width="38" height="30" rx="4" fill="#ffe6c2" stroke="#c98a4e" strokeWidth="2" />
          <path d="M-5 0 L19 -18 L43 0 Z" fill="#d97757" />
          <rect x="14" y="14" width="10" height="16" rx="2" fill="#c98a4e" />
        </g>
      ) : null}

      <HeroArt hero={frame.hero} x={112} y={138} />

      {frame.hasSeed ? (
        <g transform="translate(152 146)">
          <ellipse cx="0" cy="0" rx="7" ry="11" fill="#8a5a3a" transform="rotate(24)" />
          <path d="M6 -8 q6 -4 10 0" fill="none" stroke="#63cfb4" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : null}

      {frame.action === "种下种子" ? (
        <g transform="translate(188 162)">
          <ellipse cx="0" cy="16" rx="28" ry="9" fill="#7a5233" />
          <path d="M0 12 V-4" stroke="#3f8a5c" strokeWidth="3" strokeLinecap="round" />
          <path d="M0 -2 q-12 -8 -16 2 q10 5 16 -2z" fill="#63cfb4" />
          <path d="M0 -4 q12 -10 16 0 q-10 6 -16 0z" fill="#8fe4cc" />
        </g>
      ) : null}

      {frame.action === "浇水" ? (
        <g transform="translate(168 128)">
          <rect x="0" y="0" width="26" height="20" rx="5" fill="#8fb6d9" />
          <path d="M26 8 L38 0" stroke="#8fb6d9" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 4 l4 4 M44 10 l4 4" stroke="#cfeaff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M-4 6 q-8 0 -8 8" fill="none" stroke="#8fb6d9" strokeWidth="4" strokeLinecap="round" />
        </g>
      ) : null}

      {index === 0 && frame.time !== "深夜" ? <circle cx="42" cy="42" r="6" fill="#ffffff" opacity=".35" /> : null}
    </>
  );
}

export default function StoryChallenge() {
  const run = useChallengeRun("story");
  const { band } = useAgeBand();
  const level = run.level;
  const levelDef = STORY_LEVELS[level];
  const [picks, setPicks] = useState<Record<string, string | undefined>>({});
  const [frames, setFrames] = useState<Frame[]>(() => levelDef.draft.map((f) => ({ ...f })));
  const [checked, setChecked] = useState(false);
  const [openCard, setOpenCard] = useState<string | null>(levelDef.cards[0]?.key ?? null);
  const [showDiscovery, setShowDiscovery] = useState(false);

  useEffect(() => {
    const def = STORY_LEVELS[level];
    setPicks({});
    setFrames(def.draft.map((f) => ({ ...f })));
    setChecked(false);
    setOpenCard(def.cards[0]?.key ?? null);
    setShowDiscovery(false);
  }, [level]);

  const result = checkStory(frames);
  const badPanels = new Set(result.issues.map((i) => i.panelIndex));
  const passPanels = 3 - badPanels.size;

  const pickOption = (cardKey: string, optionId: string) => {
    if (checked && result.ok) return;
    setPicks((old) => ({ ...old, [cardKey]: optionId }));
    setFrames(levelDef.draft.map((f) => ({ ...f })));
    setChecked(false);
  };

  const preview = () => {
    const next = applyCards(levelDef, picks);
    setFrames(next);
    setChecked(true);
    const r = checkStory(next);
    if (r.ok) run.markSolved(level, 3, 100);
  };

  const onAction = () => {
    if (checked && result.ok) {
      if (level < 2) {
        run.setLevel(level + 1);
      } else {
        setShowDiscovery(true);
      }
      return;
    }
    if (checked && !result.ok) {
      setChecked(false);
      return;
    }
    preview();
  };

  const actionLabel = checked && result.ok ? (level < 2 ? "下一关 →" : showDiscovery ? "已完成 ✓" : "收下徽章 ✨") : "预览新分镜 →";
  const firstReason = result.issues[0]?.reason ?? "";

  return (
    <ChallengeFrame
      gameId="story"
      level={level}
      band={band}
      onLevel={run.setLevel}
      solvedFlags={run.solvedFlags}
      aside={
        <TaskAside
          mission={`这个三格故事是「${levelDef.title}」。找出前后不一致的地方，选好修改卡，再预览新分镜。`}
          readText={`这个三格故事是${levelDef.title}。请找出前后不一致的地方，选好修改卡，再预览新分镜。`}
          steps={["看看哪一格画了 ✓，哪一格画了 ✗", "在修改卡里选一个方案", "点「预览新分镜」检查是否全部通过"]}
          metric={`分镜 ${passPanels} / 3`}
          metricTone={passPanels === 3 ? "" : "warn"}
          tip={hintFor(band, "story")}
        band={band}
          extra={
            <>
              {checked ? (
                <FeedbackBox tone={result.ok ? "ok" : "hint"}>
                  {result.ok ? "分镜通顺啦！主角、道具、顺序和时间都对得上。" : `还有 ${badPanels.size} 格没通过：${firstReason}。换一张修改卡试试看。`}
                </FeedbackBox>
              ) : null}
              {run.allSolved && (showDiscovery || level === 2) ? <DiscoveryCard gameId="story" /> : null}
              {<ChallengeWhy gameId="story" level={level} show={run.isSolved(level)} />}
            </>
          }
          actionLabel={actionLabel}
          onAction={onAction}
          actionDisabled={checked && result.ok && level === 2 && showDiscovery}
        />
      }
    >
      <div className="ch-boardwrap">
        <div className="ch-board">
          <svg viewBox="0 0 920 430" preserveAspectRatio="xMidYMid meet" role="img" aria-label="绘本分镜工作台：三格分镜">
            <defs>
              <linearGradient id="storyBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#493859" />
                <stop offset="1" stopColor="#73506b" />
              </linearGradient>
              <pattern id="storyGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V32" fill="none" stroke="#f5d8e8" strokeOpacity=".07" strokeWidth="1" />
              </pattern>
              {frames.map((_, i) => (
                <clipPath key={i} id={`storyClip${i}`}>
                  <rect x="14" y="14" width="248" height="190" rx="12" />
                </clipPath>
              ))}
            </defs>
            <rect width="920" height="430" rx="22" fill="url(#storyBg)" />
            <rect width="920" height="430" rx="22" fill="url(#storyGrid)" />
            <rect x="24" y="16" width="104" height="26" rx="13" fill="#553f66" />
            <text x="76" y="34" fill="#f3e2ee" fontSize="12.5" fontWeight="700" textAnchor="middle">分镜工作台</text>

            {frames.map((frame, i) => {
              const issue = result.issues.find((x) => x.panelIndex === i);
              return (
                <g key={i} transform={`translate(${24 + i * 300} 48)`}>
                  <rect x="4" y="6" width="276" height="300" rx="16" fill="#2a1d33" opacity=".35" />
                  <rect width="276" height="300" rx="16" fill="#fff0d7" />
                  <g clipPath={`url(#storyClip${i})`}>
                    <StoryScene frame={frame} index={i} />
                  </g>
                  <text x="20" y="232" fontSize="15.5" fontWeight="800" fill="#29264b">
                    {i + 1}　{frame.time} · {frame.place}
                  </text>
                  <text x="20" y="254" fontSize="12.5" fill="#4f4863">{frame.caption}</text>
                  {issue ? (
                    <text x="20" y="280" fontSize="11.5" fontWeight="700" fill="#c9503a">✗ {issue.reason}</text>
                  ) : (
                    <text x="20" y="280" fontSize="11.5" fontWeight="700" fill="#2a7c66">✓ 这一格没问题</text>
                  )}
                  <g transform="translate(248 22)">
                    <circle r="13" fill={issue ? "#f39a86" : "#7cd6be"} />
                    <path
                      d={issue ? "M-5 -5 L5 5 M5 -5 L-5 5" : "M-5 0 L-1 4 L6 -5"}
                      fill="none"
                      stroke="#2b2330"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              );
            })}

            <g>
              <rect x="270" y="374" width="380" height="30" rx="15" fill={result.ok ? "#275a4b" : "#5a3d66"} />
              <text x="460" y="394" fill={result.ok ? "#e4f1e5" : "#f7e7f2"} fontSize="13" fontWeight="800" textAnchor="middle">
                {result.ok ? "分镜 3 / 3 ✓" : checked ? `还有 ${badPanels.size} 格：${firstReason}` : "检查角色与物品是否一致"}
              </text>
            </g>
          </svg>
        </div>
      </div>
      <div className="ch-dock">
        {levelDef.cards.map((card, i) => {
          const picked = card.options.find((o) => o.id === picks[card.key]);
          return (
            <DockCard
              key={card.key}
              n={i + 1}
              title={card.title}
              subtitle={picked ? picked.label : "请选择方案"}
              active={openCard === card.key}
              onClick={() => setOpenCard(openCard === card.key ? null : card.key)}
            >
              {openCard === card.key ? (
                <div className="ch-opts">
                  {card.options.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`ch-opt ${picks[card.key] === o.id ? "on" : ""}`}
                      aria-pressed={picks[card.key] === o.id}
                      onClick={() => pickOption(card.key, o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </DockCard>
          );
        })}
      </div>
    </ChallengeFrame>
  );
}
