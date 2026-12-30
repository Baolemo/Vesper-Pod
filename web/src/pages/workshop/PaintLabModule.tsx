import { useMemo, useState } from "react";
import { ApiError } from "../../api";
import {
  PAINT_HINTS,
  PAINT_OPTIONS,
  PAINT_SLOTS,
  PAINT_SLOT_NAMES,
  composePaint,
  defaultPrompt,
  describePrompt,
  diffPaint,
  normalizePrompt,
  optionLabel,
  type PaintPrompt,
  type PaintScene,
  type PaintSlot,
} from "../../lib/paintLab";
import { fetchWorkshopProject, revisionTime, saveWorkshopProject, type OpenedProject, type WorkshopRevision } from "./workshopApi";

interface Props {
  childId: number;
  project: OpenedProject | null;
  defaultTitle: string;
  onSaved: (id: number) => void;
  toast: (msg: string) => void;
}

const DECLARATION = "画面由本地规则按我选的词卡合成，是我自己选择并修改的。";

export default function PaintLabModule({ childId, project, defaultTitle, onSaved, toast }: Props) {
  const [prompt, setPrompt] = useState<PaintPrompt>(() => (project ? normalizePrompt(project.data?.prompt) : defaultPrompt()));
  const [title, setTitle] = useState(project?.title ?? defaultTitle);
  const [projectId, setProjectId] = useState<number | null>(project?.id ?? null);
  const [revisions, setRevisions] = useState<WorkshopRevision[]>(project?.revisions ?? []);
  const [compareRev, setCompareRev] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [openHint, setOpenHint] = useState<number | null>(null);

  const scene = useMemo(() => composePaint(prompt), [prompt]);
  const versions = useMemo(() => [...revisions].sort((a, b) => b.revision - a.revision), [revisions]);

  const prevRevision = useMemo(() => {
    if (versions.length === 0) return null;
    if (compareRev != null) return versions.find((v) => v.revision === compareRev) ?? null;
    const latest = versions[0];
    const latestPrompt = normalizePrompt(latest.data?.prompt);
    if (diffPaint(latestPrompt, prompt).length > 0) return latest;
    return versions[1] ?? latest;
  }, [versions, compareRev, prompt]);

  const prevPrompt = prevRevision ? normalizePrompt(prevRevision.data?.prompt) : null;
  const changes = prevPrompt ? diffPaint(prevPrompt, prompt) : [];

  const pick = (slot: PaintSlot, id: string) => setPrompt((p) => ({ ...p, [slot]: id }));

  const save = async () => {
    setBusy(true);
    try {
      const version = versions.length + 1;
      const res = await saveWorkshopProject({
        childId,
        projectId,
        template: "paintlab",
        title: title.trim() || defaultTitle,
        data: { prompt, scene, version },
        reason: reason.trim() || `保存第 ${version} 版画面`,
        declaration: DECLARATION,
      });
      setProjectId(res.id);
      setReason("");
      const fresh = await fetchWorkshopProject(res.id);
      setRevisions(fresh.revisions);
      setCompareRev(null);
      onSaved(res.id);
      toast(`已保存为第 ${res.revision} 版`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "保存失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ws-module">
      <div className="card ws-stage">
        <div className="ws-head">
          <div>
            <h2>AI 绘画实验室</h2>
            <p>选四个词卡，看看画面会怎么变。改一个词，画面就跟着变一处。</p>
          </div>
          <span className="ws-sim"><i />本地模拟 · 不是真实 AI 生成</span>
        </div>

        <div>
          {PAINT_SLOTS.map((slot) => (
            <div className="ws-option-row" key={slot}>
              <span className="ws-option-name">{PAINT_SLOT_NAMES[slot]}</span>
              <div className="ws-chips">
                {PAINT_OPTIONS[slot].map((o) => (
                  <button key={o.id} type="button" className={`ws-chip ${prompt[slot] === o.id ? "on" : ""}`} onClick={() => pick(slot, o.id)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="ws-say">{describePrompt(prompt)}</p>

        <div className="ws-canvas">
          <PaintSceneSvg scene={scene} idPrefix="cur" />
          <div className="ws-canvas-cap">
            <span>{scene.subject.label} · {optionLabel("place", prompt.place)} · {optionLabel("style", prompt.style)}</span>
            <span>固定规则合成 · 同一组词卡永远是同一张图</span>
          </div>
        </div>

        <div>
          <p className="kicker">想一想（可选难度提示）</p>
          <div className="ws-chips">
            {PAINT_HINTS.map((h, i) => (
              <button key={h} type="button" className={`ws-hint ${openHint === i ? "on" : ""}`} style={{ width: "auto" }} onClick={() => setOpenHint(openHint === i ? null : i)}>
                {h}
              </button>
            ))}
          </div>
        </div>
      </div>

      <aside className="card ws-side">
        <div className="ws-field">
          <label htmlFor="pl-title">作品标题</label>
          <input id="pl-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} />
        </div>

        <div className="ws-field">
          <label htmlFor="pl-reason">我为什么这样改？</label>
          <textarea id="pl-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="比如：换成霓虹以后，小芽像在发光…" />
        </div>

        <div className="ws-actions">
          <button className="btn btn-gold" type="button" disabled={busy} onClick={save}>
            {busy ? "保存中…" : projectId ? "保存新版本" : "保存这一版"}
          </button>
        </div>

        <div>
          <p className="kicker">版本对比</p>
          {prevPrompt && prevRevision ? (
            <>
              <div className="ws-compare">
                <div className="ws-canvas">
                  <PaintSceneSvg scene={composePaint(prevPrompt)} idPrefix="prev" />
                  <div className="ws-canvas-cap"><span>v{prevRevision.revision}（已保存）</span></div>
                </div>
                <div className="ws-canvas">
                  <PaintSceneSvg scene={scene} idPrefix="now" />
                  <div className="ws-canvas-cap"><span>现在（还没保存）</span></div>
                </div>
              </div>
              <div className="ws-diff">
                {changes.length === 0 ? (
                  <div className="ws-diff-row none">和 v{prevRevision.revision} 的画面一模一样</div>
                ) : (
                  changes.map((c) => (
                    <div className="ws-diff-row" key={c}>改动了 {c}</div>
                  ))
                )}
              </div>
              <button
                className="btn btn-ghost btn-sm btn-block"
                type="button"
                onClick={() => { setPrompt(prevPrompt); toast(`已把 v${prevRevision.revision} 的要求放回编辑器，改完再保存新版本`); }}
              >
                拿上一版再改改
              </button>
            </>
          ) : (
            <p className="ws-note">保存第一版以后，这里会把「上一版」和「现在」并排放在一起，告诉你哪几处变了。</p>
          )}
        </div>

        {versions.length > 0 && (
          <div className="ws-field">
            <label>和哪一版比</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {versions.slice(0, 6).map((v) => (
                <div key={v.revision} className={`ws-ver ${compareRev === v.revision ? "on" : ""}`}>
                  <b>v{v.revision}</b>
                  <span>{revisionTime(v.createdAt)} · {v.reason}</span>
                  {v.revision === versions[0].revision && <span className="chip mint">最新</span>}
                  <button type="button" onClick={() => setCompareRev(v.revision)}>跟它比</button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="ws-declare">
          <textarea value={DECLARATION} readOnly aria-label="AI 协作声明" />
        </div>
        <p className="ws-note">这里的画面由本地固定规则合成，没有调用真实模型；词卡是你自己选的，所以作品是你的。</p>
      </aside>
    </div>
  );
}

function PaintSceneSvg({ scene, idPrefix }: { scene: PaintScene; idPrefix: string }) {
  const p = scene.prompt;
  const placeDecor = scene.decorations[1] ?? "";
  const neon = scene.light.stroke === "neon";
  const crayon = p.style === "crayon";
  const outline = neon || crayon ? scene.light.tint : p.style === "papercut" ? "#FFFFFF" : "#3B3475";
  const outlineWidth = crayon ? scene.light.strokeWidth + 1 : neon ? scene.light.strokeWidth : p.style === "papercut" ? 3 : scene.light.strokeWidth - 1;
  const ink = "#2B2A4C";

  return (
    <svg viewBox="0 0 480 320" role="img" aria-label={`${scene.subject.label}在${optionLabel("place", p.place)}的画面`}>
      <defs>
        <linearGradient id={`${idPrefix}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={scene.sky[0]} />
          <stop offset="100%" stopColor={scene.sky[1]} />
        </linearGradient>
        <radialGradient id={`${idPrefix}-glow`}>
          <stop offset="0%" stopColor="#FFF7CF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFF7CF" stopOpacity="0" />
        </radialGradient>
        {neon && (
          <filter id={`${idPrefix}-neon`}>
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      <rect width="480" height="320" fill={`url(#${idPrefix}-sky)`} />

      {p.style === "watercolor" && (
        <g opacity="0.22">
          <circle cx="96" cy="72" r="52" fill="#FFFFFF" />
          <circle cx="380" cy="58" r="64" fill="#FFFFFF" />
          <circle cx="300" cy="140" r="44" fill="#FFFFFF" />
        </g>
      )}

      {placeDecor === "planets" && (
        <g>
          <circle cx="88" cy="70" r="26" fill="#F6B07C" />
          <ellipse cx="88" cy="70" rx="40" ry="10" fill="none" stroke="#FCEFD4" strokeWidth="3" />
          <circle cx="404" cy="96" r="16" fill="#8FD9C4" />
        </g>
      )}
      {scene.decorations.includes("stars") && (
        <g fill="#FFF2C7">
          {[[60, 40], [150, 28], [338, 44], [430, 30], [250, 60], [200, 96], [40, 128]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 7} L${x + 2.4} ${y - 2.4} L${x + 7} ${y} L${x + 2.4} ${y + 2.4} L${x} ${y + 7} L${x - 2.4} ${y + 2.4} L${x - 7} ${y} L${x - 2.4} ${y - 2.4} Z`} />
          ))}
        </g>
      )}
      {scene.decorations.includes("rainbow") && (
        <g fill="none" strokeWidth="9" opacity="0.9">
          <path d="M120 236 A120 120 0 0 1 360 236" stroke="#F3B7C6" />
          <path d="M138 236 A102 102 0 0 1 342 236" stroke="#F8E3A3" />
          <path d="M156 236 A84 84 0 0 1 324 236" stroke="#8FD9C4" />
          <path d="M174 236 A66 66 0 0 1 306 236" stroke="#7FA9F0" />
        </g>
      )}

      <rect y="236" width="480" height="84" fill={scene.ground} />

      {placeDecor === "flowers" && (
        <g>
          {[[66, 246], [128, 274], [356, 250], [420, 282]].map(([x, y], i) => (
            <g key={i}>
              <line x1={x} y1={y} x2={x} y2={y + 20} stroke="#4E8F62" strokeWidth="3" />
              <circle cx={x} cy={y} r="8" fill={["#F3B7C6", "#F8E3A3", "#FFFDF8", "#C9B6F5"][i]} />
              <circle cx={x} cy={y} r="3" fill="#F7C36B" />
            </g>
          ))}
        </g>
      )}
      {placeDecor === "bubbles" && (
        <g fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.6">
          <circle cx="70" cy="196" r="12" />
          <circle cx="110" cy="150" r="7" />
          <circle cx="404" cy="188" r="14" />
          <circle cx="430" cy="132" r="6" />
        </g>
      )}
      {placeDecor === "books" && (
        <g>
          <rect x="40" y="150" width="118" height="86" rx="8" fill="#B58B52" />
          {[0, 1, 2].map((r) => (
            <g key={r}>
              <rect x="46" y={158 + r * 26} width="106" height="6" fill="#8C6A3E" />
              {[0, 1, 2, 3, 4].map((c) => (
                <rect key={c} x={52 + c * 20} y={162 + r * 26} width="12" height="20" fill={["#E76F51", "#6C5BC9", "#2F9E8F", "#F7C36B", "#5B9BE6"][(c + r) % 5]} />
              ))}
            </g>
          ))}
        </g>
      )}

      {scene.light.glow && <circle cx="240" cy="176" r="104" fill={`url(#${idPrefix}-glow)`} />}

      <g
        filter={neon ? `url(#${idPrefix}-neon)` : undefined}
        stroke={outline}
        strokeWidth={outlineWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={p.style === "watercolor" ? 0.92 : 1}
      >
        <Subject kind={scene.subject.kind} color={scene.subject.color} accent={scene.subject.accent} ink={ink} />
      </g>

      {scene.decorations.includes("rain") && (
        <g stroke="#EAF6FF" strokeWidth="2.5" strokeLinecap="round" opacity="0.85">
          {Array.from({ length: 16 }).map((_, i) => {
            const x = 24 + i * 29;
            const y = 18 + ((i * 37) % 70);
            return <line key={i} x1={x} y1={y} x2={x - 7} y2={y + 22} />;
          })}
        </g>
      )}
    </svg>
  );
}

function Subject({ kind, color, accent, ink }: { kind: string; color: string; accent: string; ink: string }) {
  if (kind === "robot") {
    return (
      <g fill={color}>
        <line x1="240" y1="130" x2="240" y2="112" stroke={ink} strokeWidth="3" />
        <circle cx="240" cy="108" r="6" fill={accent} />
        <rect x="212" y="132" width="56" height="44" rx="12" />
        <rect x="206" y="184" width="68" height="56" rx="14" />
        <circle cx="228" cy="152" r="5" fill={ink} />
        <circle cx="252" cy="152" r="5" fill={ink} />
        <line x1="228" y1="164" x2="252" y2="164" stroke={ink} strokeWidth="3" />
        <rect x="222" y="198" width="36" height="16" rx="6" fill={accent} />
      </g>
    );
  }
  if (kind === "alien") {
    return (
      <g fill={color}>
        <line x1="226" y1="128" x2="216" y2="106" stroke={ink} strokeWidth="3" />
        <line x1="254" y1="128" x2="264" y2="106" stroke={ink} strokeWidth="3" />
        <circle cx="214" cy="102" r="5" fill={accent} />
        <circle cx="266" cy="102" r="5" fill={accent} />
        <ellipse cx="240" cy="152" rx="38" ry="30" />
        <ellipse cx="240" cy="216" rx="32" ry="42" />
        <circle cx="226" cy="148" r="4.5" fill={ink} />
        <circle cx="240" cy="140" r="4.5" fill={ink} />
        <circle cx="254" cy="148" r="4.5" fill={ink} />
        <path d="M228 162 Q240 172 252 162" fill="none" stroke={ink} strokeWidth="3" />
        <ellipse cx="240" cy="212" rx="16" ry="10" fill={accent} />
      </g>
    );
  }
  if (kind === "cat") {
    return (
      <g fill={color}>
        <path d="M210 148 L204 112 L232 132 Z" />
        <path d="M270 148 L276 112 L248 132 Z" />
        <circle cx="240" cy="166" r="40" />
        <ellipse cx="240" cy="220" rx="34" ry="22" />
        <path d="M274 214 Q304 210 298 182" fill="none" stroke={accent} strokeWidth="7" strokeLinecap="round" />
        <circle cx="226" cy="160" r="5" fill={ink} />
        <circle cx="254" cy="160" r="5" fill={ink} />
        <path d="M234 176 Q240 182 246 176" fill="none" stroke={ink} strokeWidth="3" />
        <line x1="212" y1="176" x2="196" y2="170" stroke={ink} strokeWidth="2.4" />
        <line x1="212" y1="182" x2="196" y2="186" stroke={ink} strokeWidth="2.4" />
        <line x1="268" y1="176" x2="284" y2="170" stroke={ink} strokeWidth="2.4" />
        <line x1="268" y1="182" x2="284" y2="186" stroke={ink} strokeWidth="2.4" />
      </g>
    );
  }
  return (
    <g fill={color}>
      <path d="M240 118 Q252 96 272 100 Q266 118 240 122 Z" fill={accent} />
      <circle cx="240" cy="152" r="32" />
      <ellipse cx="240" cy="214" rx="34" ry="40" />
      <circle cx="228" cy="148" r="4.5" fill={ink} />
      <circle cx="252" cy="148" r="4.5" fill={ink} />
      <path d="M230 164 Q240 172 250 164" fill="none" stroke={ink} strokeWidth="3" />
      <path d="M222 196 Q240 208 258 196" fill="none" stroke={accent} strokeWidth="5" />
      <ellipse cx="240" cy="230" rx="12" ry="16" fill={accent} />
    </g>
  );
}
