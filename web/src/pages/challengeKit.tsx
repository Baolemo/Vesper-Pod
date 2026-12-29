import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ReadButton } from "../components/ReadButton";
import { CHALLENGE_INSIGHTS, GAME_META, GAME_ORDER, readStoredChildId, type GameId } from "../lib/challenges";
import { BANDS, whyInsight, whyPrompt, type AgeBand, type WhyChoice } from "../lib/ageBand";
import { useAgeBand } from "../lib/useAgeBand";
import { reportRun } from "./challengeRun";

export function ChallengeFrame({
  gameId,
  level,
  onLevel,
  solvedFlags,
  children,
  aside,
  band,
}: {
  gameId: GameId;
  level: number;
  onLevel: (n: number) => void;
  solvedFlags: boolean[];
  children: ReactNode;
  aside: ReactNode;
  band?: AgeBand;
}) {
  const meta = GAME_META[gameId];
  const idx = GAME_ORDER.indexOf(gameId) + 1;
  return (
    <div className="ch-page">
      <header className="ch-topbar">
        <Link to="/play" className="ch-brand">
          <span className="ch-logo" aria-hidden="true">✦</span>
          <b>启明舱</b>
          <em>VESPER POD</em>
        </Link>
        <span className="ch-head-chip">小芽游戏岛 · 挑战关</span>
      </header>
      <main className="ch-main">
        <nav className="ch-crumb" aria-label="面包屑">
          <Link to="/play">游戏岛</Link>
          <span aria-hidden="true">›</span>
          <b>{meta.skill}</b>
          <span aria-hidden="true">›</span>
          <span>挑战关</span>
        </nav>
        <div className="ch-title-row">
          <span className="ch-level-badge">{meta.level}</span>
          <h1>{meta.title}</h1>
          {band ? <span className="ch-band-chip">建议玩 {BANDS[band].session} · {BANDS[band].name}</span> : null}
          <div className="ch-level-pills" role="group" aria-label="选择小关">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                className={`ch-level-pill ${level === i ? "on" : ""} ${solvedFlags[i] ? "solved" : ""}`}
                aria-pressed={level === i}
                disabled={i > 0 && !solvedFlags[i - 1] && !solvedFlags[i]}
                onClick={() => onLevel(i)}
              >
                第 {i + 1} 关{solvedFlags[i] ? " ✓" : ""}
              </button>
            ))}
          </div>
        </div>
        <p className="ch-intro">和小芽一起动手实验 · 适合 {meta.age} 岁 · {meta.subtitle}</p>
        <div className="ch-layout">
          <section className="ch-left">{children}</section>
          <aside className="ch-aside">{aside}</aside>
        </div>
        <footer className="ch-footer">
          <span>启明舱 · 游戏岛挑战关</span>
          <span>界面状态示意 · {String(idx).padStart(2, "0")} / 0{GAME_ORDER.length}</span>
        </footer>
      </main>
    </div>
  );
}

export function DockCard({
  n,
  title,
  subtitle,
  active,
  onClick,
  disabled,
  children,
}: {
  n: number | string;
  title: string;
  subtitle?: string;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`ch-dock-card ${active ? "on" : ""} ${children ? "open" : ""}`}>
      <button type="button" className="ch-dock-btn" aria-pressed={Boolean(active)} onClick={onClick} disabled={disabled || !onClick}>
        <span className="ch-dock-num">{n}</span>
        <span className="ch-dock-copy">
          <b>{title}</b>
          {subtitle ? <small>{subtitle}</small> : null}
        </span>
      </button>
      {children ? <div className="ch-dock-extra">{children}</div> : null}
    </div>
  );
}

export function FeedbackBox({ tone, children }: { tone: "ok" | "hint" | "fail"; children: ReactNode }) {
  return (
    <div className={`ch-feedback ${tone}`} role="status">
      {children}
    </div>
  );
}

export function DiscoveryCard({ gameId }: { gameId: GameId }) {
  return (
    <div className="ch-discovery" role="status">
      <span className="ch-discovery-mark" aria-hidden="true">🌱</span>
      <div>
        <b>小芽发现卡</b>
        <p>{CHALLENGE_INSIGHTS[gameId]}</p>
      </div>
    </div>
  );
}

export function TaskAside({
  mission,
  readText,
  steps,
  metric,
  metricTone,
  tip,
  extra,
  actionLabel,
  onAction,
  actionDisabled,
  onRetry,
  retryLabel = "再试一次",
  footer,
  band = "6-8",
}: {
  mission: string;
  readText?: string;
  steps: string[];
  metric: string;
  metricTone?: "" | "warn";
  tip: string;
  extra?: ReactNode;
  actionLabel: string;
  onAction: () => void;
  actionDisabled?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  footer?: ReactNode;
  band?: AgeBand;
}) {
  const info = BANDS[band];
  const demo = info.hintMode === "demo";
  return (
    <div className="ch-aside-inner">
      <div className="ch-aside-kicker">本关任务</div>
      <h2 className="ch-aside-title">挑战目标</h2>
      <p className="ch-mission">{mission}</p>
      {readText ? <ReadButton text={readText} enabled label="🔊 读一读" /> : null}
      <div className="ch-divider" />
      {info.showSteps ? (
        <ol className="ch-steps">
          {steps.map((s, i) => (
            <li key={i}>
              <i>{i + 1}</i>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <div className={`ch-metric ${metricTone ?? ""}`}>{metric}</div>
      {!demo ? <p className="ch-tip"><b>小芽提示</b>　{tip}</p> : null}
      {extra}
      {onRetry ? (
        <button type="button" className="ch-retry" onClick={onRetry}>{retryLabel}</button>
      ) : null}
      {demo ? (
        <div className="ch-demo-hint" role="note">
          <b>小芽说</b>
          <span>{tip}</span>
        </div>
      ) : null}
      <button type="button" className="ch-action" style={{ minHeight: info.minTouchPx }} onClick={onAction} disabled={actionDisabled}>
        {actionLabel}
      </button>
      {footer}
    </div>
  );
}

export function WhyPanel({ gameId, level }: { gameId: GameId; level: number }) {
  const prompt = whyPrompt(gameId);
  const [chosen, setChosen] = useState<WhyChoice | null>(null);
  const pick = (id: WhyChoice) => {
    setChosen(id);
    void reportRun(readStoredChildId(), {
      gameId,
      level: level + 1,
      completed: false,
      attempts: 1,
      stars: 0,
      score: 0,
      insight: whyInsight(gameId, id),
    });
  };
  const right = chosen === prompt.answer;
  return (
    <div className="ch-why">
      <p className="ch-why-q">说说你的理由：{prompt.question}</p>
      {prompt.options.map((o) => (
        <button
          key={o.id}
          type="button"
          className={`ch-opt-line ${chosen === o.id ? "on" : ""}`}
          aria-pressed={chosen === o.id}
          onClick={() => pick(o.id)}
        >
          <b>{o.id}</b>
          <span>{o.text}</span>
        </button>
      ))}
      {chosen ? (
        <FeedbackBox tone={right ? "ok" : "hint"}>
          {right ? "答对了！" : `正确答案是 ${prompt.answer}。`}
          {prompt.explain}
        </FeedbackBox>
      ) : null}
    </div>
  );
}

export function ChallengeWhy({ gameId, level, show }: { gameId: GameId; level: number; show: boolean }) {
  const { band } = useAgeBand();
  if (band !== "9-12" || !show) return null;
  return <WhyPanel gameId={gameId} level={level} />;
}
