import { Link, Navigate, useParams } from "react-router-dom";
import { GAME_META, isGameId, type GameId } from "../lib/challenges";
import "./challenges.css";
import RouteChallenge from "./challenges/RouteChallenge";
import EvidenceChallenge from "./challenges/EvidenceChallenge";
import BridgeChallenge from "./challenges/BridgeChallenge";
import TrainingChallenge from "./challenges/TrainingChallenge";
import FairnessChallenge from "./challenges/FairnessChallenge";
import StoryChallenge from "./challenges/StoryChallenge";

function ComingSoon({ gameId }: { gameId: GameId }) {
  const meta = GAME_META[gameId];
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
        <div className="ch-soon">
          <span className="ch-level-badge">{meta.level}</span>
          <h1>{meta.title}</h1>
          <p className="ch-intro">和小芽一起动手实验 · 适合 {meta.age} 岁 · {meta.subtitle}</p>
          <p>这个挑战关正在赶来的路上，先去玩其他挑战关吧。</p>
          <Link className="ch-action ch-action-link" to="/play">← 回到游戏岛</Link>
        </div>
      </main>
    </div>
  );
}

export default function Challenges() {
  const { gameId } = useParams();
  if (!gameId || !isGameId(gameId)) return <Navigate to="/play" replace />;
  switch (gameId) {
    case "route":
      return <RouteChallenge />;
    case "evidence":
      return <EvidenceChallenge />;
    case "bridge":
      return <BridgeChallenge />;
    case "training":
      return <TrainingChallenge />;
    case "fairness":
      return <FairnessChallenge />;
    case "story":
      return <StoryChallenge />;
    default:
      return <ComingSoon gameId={gameId} />;
  }
}
