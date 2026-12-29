import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mascot, SproutMark } from "../components/Icons";
import IslandArt from "../components/IslandArt";
import { ReadButton } from "../components/ReadButton";
import { stopSpeaking } from "../lib/speech";
import { buildScenePrompt, classifyToy, featureLabel, trainingToys, testToys, type Feature, type PromptScene, type Toy } from "../lib/play";
import { GAME_META, GAME_ORDER, readChallengeBadges } from "../lib/challenges";
import { BAND_IDS, BANDS } from "../lib/ageBand";
import { useAgeBand } from "../lib/useAgeBand";
import "./play.css";

type Age = "little" | "primary";
type Game = "train" | "prompt" | "check";

const games: { id: Game; title: string; description: string; skill: string }[] = [
  { id: "train", title: "教小芽分类", description: "给小芽看玩具，试试它能不能认出来。", skill: "认识训练数据" },
  { id: "prompt", title: "画画指令屋", description: "选场景、选数量，让小芽画出你的想法。", skill: "表达清晰的要求" },
  { id: "check", title: "小小核对员", description: "看一看图片，检查小芽说得对不对。", skill: "核对 AI 的回答" },
];

function ToyArt({ toy }: { toy: Pick<Toy, "shape" | "color"> }) {
  const fill = toy.color === "coral" ? "#F58D70" : "#7199E9";
  const edge = toy.color === "coral" ? "#C85E49" : "#466FC3";
  return (
    <svg viewBox="0 0 100 90" aria-hidden="true" className="toy-art">
      <ellipse cx="50" cy="79" rx="32" ry="5" fill={edge} opacity=".18" />
      {toy.shape === "circle" ? <>
        <circle cx="50" cy="43" r="30" fill={edge} />
        <circle cx="50" cy="39" r="30" fill={fill} />
        <path d="M30 31 Q34 18 48 16" stroke="#fff" strokeWidth="4" opacity=".55" fill="none" strokeLinecap="round" />
      </> : <>
        <path d="M46 13 Q50 6 55 14 L84 65 Q88 73 78 74 H22 Q12 74 17 65Z" fill={edge} />
        <path d="M46 9 Q50 2 55 10 L84 61 Q88 69 78 70 H22 Q12 70 17 61Z" fill={fill} />
        <path d="M48 18 L32 46" stroke="#fff" strokeWidth="4" opacity=".55" fill="none" strokeLinecap="round" />
      </>}
    </svg>
  );
}

function SceneArt({ scene, count, cover = false }: { scene: PromptScene; count: number; cover?: boolean }) {
  return (
    <svg viewBox="0 0 360 210" preserveAspectRatio={cover ? "xMidYMid slice" : "xMidYMid meet"} role="img" aria-label={scene === "garden" ? `花园里有 ${count} 朵花` : `月球旁有 ${count} 颗星星`} className="scene-art">
      <rect width="360" height="210" rx="18" fill={scene === "garden" ? "#BCE9EE" : "#343566"} />
      {scene === "garden" ? <>
        <circle cx="292" cy="39" r="23" fill="#FFDC80" />
        <path d="M0 133 Q75 78 172 135 T360 115 V210 H0Z" fill="#91D5AC" />
        <path d="M0 160 Q100 120 195 157 T360 142 V210 H0Z" fill="#64B991" />
        {Array.from({ length: count }, (_, i) => {
          const x = 180 + (i - (count - 1) / 2) * 65;
          const y = 100 + (i % 2) * 12;
          return <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 7 V55 M0 39 Q-21 20 -23 32 Q-18 45 0 45" stroke="#318368" strokeWidth="5" fill="#4A9F76" />
            {[0, 1, 2, 3, 4].map(n => <ellipse key={n} cx="0" cy="-13" rx="8" ry="11" fill={i % 2 ? "#F8A1A6" : "#F5A065"} transform={`rotate(${n * 72})`} />)}
            <circle r="8" fill="#FFE294" />
          </g>;
        })}
      </> : <>
        <path d="M0 165 Q65 121 131 161 T260 150 T360 137 V210 H0Z" fill="#7779A9" />
        <ellipse cx="74" cy="174" rx="24" ry="7" fill="#62658F" />
        <ellipse cx="275" cy="190" rx="34" ry="8" fill="#62658F" />
        <path d="M50 32 A24 24 0 1 0 70 67 A22 22 0 0 1 50 32" fill="#FFF0B1" />
        {Array.from({ length: count }, (_, i) => <path key={i} d="M0 -17 L5 -5 L18 -4 L8 5 L11 18 L0 11 L-12 18 L-8 5 L-18 -4 L-5 -5Z" fill="#FFDC80" transform={`translate(${180 + (i - (count - 1) / 2) * 64} ${65 + (i % 2) * 28})`} />)}
      </>}
    </svg>
  );
}

function GameBadge({ id }: { id: Game }) {
  if (id === "train") return <div className="game-badge toys"><ToyArt toy={{ shape: "circle", color: "coral" }} /><ToyArt toy={{ shape: "triangle", color: "blue" }} /></div>;
  if (id === "prompt") return <div className="game-badge"><SceneArt scene="garden" count={2} cover /></div>;
  return <div className="game-badge"><SceneArt scene="moon" count={3} cover /></div>;
}

function TrainGame({ age, complete }: { age: Age; complete: () => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [tested, setTested] = useState(false);
  const [feature, setFeature] = useState<Feature>("shape");
  const examples = trainingToys.filter(t => selected.includes(t.id));
  const tests = age === "little" ? testToys.slice(0, 2) : testToys;
  const results = tests.map(t => classifyToy(t, examples, feature));
  const ready = results.every(Boolean);
  return <>
    <h2>先给小芽看几个玩具</h2>
    <p className="play-instruction">点选形状卡片，试试只教一种样本会怎样。</p>
    <ReadButton enabled text="点选形状卡片，试试只教一种样本会怎样。" />
    {age === "primary" && <><p className="play-label">让小芽按什么来认？</p><div className="count-options">{(["shape", "color"] as const).map(f => <button type="button" key={f} className={feature === f ? "selected" : ""} aria-pressed={feature === f} onClick={() => { setFeature(f); setSelected([]); setTested(false); }}>{f === "shape" ? "按形状" : "按颜色"}</button>)}</div></>}
    <div className="toy-grid">
      {trainingToys.map(t => <button type="button" className={selected.includes(t.id) ? "toy-card selected" : "toy-card"} key={t.id} aria-pressed={selected.includes(t.id)} onClick={() => {
        setSelected(old => old.includes(t.id) ? old.filter(x => x !== t.id) : [...old, t.id]); setTested(false);
      }}>
        <ToyArt toy={t} /><span>{featureLabel(t[feature])}</span><small>{selected.includes(t.id) ? "看过了 ✓" : "给小芽看"}</small>
      </button>)}
    </div>
    <button className="play-action" type="button" disabled={!selected.length} onClick={() => setTested(true)}>让小芽猜一猜</button>
    {tested && <div className="play-result" role="status">
      <h3>小芽的猜测</h3>
      <div className="test-grid">{tests.map((t, i) => <div className="test-toy" key={t.id}><ToyArt toy={t} /><b>{featureLabel(results[i])}</b></div>)}</div>
      <p>{ready ? feature === "shape" ? "两种形状都见过，小芽认出了这些形状。颜色变了也能认出来。" : "两种颜色都见过，小芽认出了这些颜色。形状变了也能认出来。" : "有一种特征还没见过。补上相应样本，再试一次。"}</p>
      {ready && <button type="button" className="play-action" onClick={complete}>收下训练徽章</button>}
    </div>}
  </>;
}

function PromptGame({ age, complete }: { age: Age; complete: () => void }) {
  const [scene, setScene] = useState<PromptScene>("garden");
  const [count, setCount] = useState(1);
  const [drawn, setDrawn] = useState(false);
  const [matches, setMatches] = useState(false);
  const goalCount = age === "little" ? 2 : 3;
  const changeScene = (s: PromptScene) => { setScene(s); setDrawn(false); setMatches(false); };
  return <>
    <h2>帮小芽画一幅画</h2>
    <p className="play-instruction">任务是画花园，画上 {goalCount} 朵花。</p>
    <ReadButton enabled text={`任务是画花园。请告诉小芽画 ${goalCount} 朵花。`} />
    <p className="play-label">选一个场景</p>
    <div className="scene-options">{(["garden", "moon"] as const).map(s => <button type="button" key={s} className={scene === s ? "scene-option selected" : "scene-option"} aria-pressed={scene === s} onClick={() => changeScene(s)}><SceneArt scene={s} count={1} /><b>{s === "garden" ? "花园" : "月球"}</b></button>)}</div>
    <p className="play-label">选数量</p>
    <div className="count-options">{[1, 2, 3].map(n => <button type="button" key={n} className={count === n ? "selected" : ""} aria-pressed={count === n} onClick={() => { setCount(n); setDrawn(false); setMatches(false); }}>{n}</button>)}</div>
    <div className="prompt-preview">你的指令　{buildScenePrompt(scene, count)}</div>
    <button type="button" className="play-action" onClick={() => { setDrawn(true); setMatches(scene === "garden" && count === goalCount); }}>让小芽画画</button>
    {drawn && <div className="play-result" role="status"><h3>画出来了</h3><SceneArt scene={scene} count={count} /><p>{matches ? "场景和数量都说清楚了，画面符合任务。" : `看看任务需要花园里的 ${goalCount} 朵花。改一改指令，再画一次。`}</p>{matches && <button type="button" className="play-action" onClick={complete}>收下指令徽章</button>}</div>}
  </>;
}

function CheckGame({ age, complete }: { age: Age; complete: () => void }) {
  const rounds = age === "little" ? [{ actual: 2, claim: 3 }, { actual: 1, claim: 1 }] : [{ actual: 3, claim: 2 }, { actual: 2, claim: 2 }, { actual: 1, claim: 3 }];
  const [round, setRound] = useState(0);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [finished, setFinished] = useState(false);
  const item = rounds[round];
  const correct = choice === (item.actual === item.claim);
  return <>
    <h2>小芽说得对吗？</h2>
    <p className="play-instruction">数一数图里的星星，再检查小芽的话。</p>
    <ReadButton enabled text={`小芽说，图里有 ${item.claim} 颗星星。请数一数，看看说得对不对。`} />
    <div className="check-scene"><SceneArt scene="moon" count={item.actual} /></div>
    <p className="prompt-preview">小芽说　图里有 {item.claim} 颗星星。</p>
    <div className="count-options">{[true, false].map(v => <button type="button" key={String(v)} className={choice === v ? "selected" : ""} aria-pressed={choice === v} onClick={() => { setChoice(v); setFinished(false); }}>{v ? "说得对" : "说错了"}</button>)}</div>
    {choice !== null && <div className="play-result" role="status"><p>{correct ? `核对成功！图里有 ${item.actual} 颗星星。` : "再指着星星数一遍，看看数量是否一样。"}</p>
      {correct && (round < rounds.length - 1 ? <button type="button" className="play-action" onClick={() => { setRound(round + 1); setChoice(null); }}>下一张图片</button> : <button type="button" className="play-action" onClick={() => { setFinished(true); complete(); }}>收下核对徽章</button>)}
    </div>}
    <span className="play-round">第 {round + 1} / {rounds.length} 张 {finished ? "· 已完成" : ""}</span>
  </>;
}

export default function Play() {
  const [age, setAge] = useState<Age>("little");
  const [game, setGame] = useState<Game | null>(null);
  const [completed, setCompleted] = useState<Game[]>([]);
  const [celebrate, setCelebrate] = useState(false);
  const [challengeBadges, setChallengeBadges] = useState<string[]>(() => readChallengeBadges());
  const { band, child, choose } = useAgeBand();
  useEffect(() => { setChallengeBadges(readChallengeBadges()); }, [game]);
  useEffect(() => () => stopSpeaking(), []);
  const open = (id: Game) => { stopSpeaking(); setGame(id); setCelebrate(false); };
  const hub = () => { stopSpeaking(); setGame(null); setCelebrate(false); };
  const complete = () => { setCompleted(old => old.includes(game!) ? old : [...old, game!]); setCelebrate(true); stopSpeaking(); };
  return <main className="play-page">
    <header className="play-header">
      <Link to="/login" className="play-brand"><span><SproutMark /></span>启明舱</Link>
      <Link className="play-exit" to="/login">家长入口</Link>
    </header>
    <div className="band-bar" role="group" aria-label="选择年龄阶段">
      <span className="band-bar-label">年龄阶段</span>
      {BAND_IDS.map((b) => (
        <button key={b} type="button" className={`band-pill ${band === b ? "on" : ""}`} aria-pressed={band === b} onClick={() => void choose(b)}>
          {BANDS[b].name} <small>{b} 岁</small>
        </button>
      ))}
      <span className="band-bar-note">{child ? `当前孩子：${child.name}` : "游客默认"} · 建议玩 {BANDS[band].session}</span>
    </div>
    {game === null ? <>
      <section className="play-hero">
        <div className="play-hero-copy"><span className="play-kicker">小芽的游戏岛</span><h1>来教小芽玩游戏！</h1><p>点一点、试一试，看看 AI 是怎样学会新本领的。</p>
          <div className="age-picker" aria-label="选择体验年龄">
            <button type="button" aria-pressed={age === "little"} onClick={() => setAge("little")}>幼儿体验</button>
            <button type="button" aria-pressed={age === "primary"} onClick={() => setAge("primary")}>小学体验</button>
          </div>
        </div>
        <div className="play-hero-art"><IslandArt /><div className="play-mascot"><Mascot size={105} /></div></div>
      </section>
      <section className="play-games"><div className="play-section-head"><h2>选一个游戏</h2><span>已获得 {completed.length} / 3 枚徽章</span></div>
        <div className="play-game-grid">{games.map(g => <button type="button" className="play-game-card" key={g.id} onClick={() => open(g.id)}>
          <GameBadge id={g.id} /><div className="game-card-copy"><span className="game-skill">{completed.includes(g.id) ? "✓ 已完成" : g.skill}</span><h3>{g.title}</h3><p>{g.description}</p><b>开始游戏 <span aria-hidden="true">→</span></b></div>
        </button>)}</div>
      </section>
      <section className="play-games play-challenges">
        <div className="play-section-head"><h2>进阶挑战</h2><span>已获得 {challengeBadges.length} / {GAME_ORDER.length} 枚徽章</span></div>
        <p className="play-challenge-lead">六款动手实验挑战关：规划路线、核实证据、造桥、训练外星生物、公平测试、当绘本导演。免登录，直接在浏览器里玩。</p>
        <div className="play-game-grid play-challenge-grid">
          {GAME_ORDER.map(id => {
            const meta = GAME_META[id];
            const done = challengeBadges.includes(id);
            return (
              <Link key={id} to={`/play/challenge/${id}`} className="play-game-card play-challenge-card">
                <div className="play-challenge-top" aria-hidden="true">
                  <span className={`play-challenge-level ${done ? "done" : ""}`}>{done ? "✓ 已获得徽章" : meta.level}</span>
                  <span className="play-challenge-dots">{GAME_ORDER.indexOf(id) + 1} / {GAME_ORDER.length}</span>
                </div>
                <div className="game-card-copy">
                  <span className="game-skill">{meta.skill} · 适龄 {meta.age} 岁</span>
                  <h3>{meta.title}</h3>
                  <p>{meta.subtitle}</p>
                  {band === "3-5" ? <span className="play-gentle">这个阶段建议大人陪着一起玩</span> : null}
                  <b>进入挑战 <span aria-hidden="true">→</span></b>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      <p className="play-foot">体验无需登录。徽章仅在本次打开页面期间保留。</p>
    </> : <section className="play-game-panel">
      <button className="play-back" type="button" onClick={hub}>← 返回游戏岛</button>
      <div className="play-game-title"><Mascot size={62} /><div><span className="play-kicker">小芽陪你玩</span><h1>{games.find(g => g.id === game)?.title}</h1></div></div>
      {celebrate ? <div className="play-celebrate" role="status"><span aria-hidden="true">★</span><h2>获得徽章！</h2><p>你完成了「{games.find(g => g.id === game)?.skill}」的体验。</p><button className="play-action" type="button" onClick={hub}>回游戏岛选下一个</button><button className="play-back" type="button" onClick={() => open(game)}>再玩一次</button></div> :
        game === "train" ? <TrainGame age={age} complete={complete} /> : game === "prompt" ? <PromptGame age={age} complete={complete} /> : <CheckGame age={age} complete={complete} />}
    </section>}
  </main>;
}

