import { useEffect, useMemo, useRef, useState } from "react";
import type { Question } from "../api";
import { SceneArt } from "./Scenes";
import { CatArt, DogArt } from "./Icons";

interface Props {
  question: Question;
  value: any;
  onChange: (v: any) => void;
  disabled?: boolean;
}

// 说明：Classify / MultiSelect 等连续点击通过函数式更新合并，避免快速点击时状态互相覆盖。

export function QuestionView({ question, value, onChange, disabled }: Props) {
  const p = question.payload ?? {};
  switch (question.type) {
    case "single_choice":
      return (
        <div className="opts">
          {(p.options ?? []).map((o: any) => (
            <button key={o.id} type="button" className={`opt ${value === o.text ? "on" : ""}`} disabled={disabled} onClick={() => onChange(o.text)}>
              <span className="radio" />
              {o.text}
            </button>
          ))}
        </div>
      );
    case "multi_select": {
      const arr: string[] = Array.isArray(value) ? value : [];
      return (
        <div className="opts">
          {(p.options ?? []).map((o: any) => {
            const on = arr.includes(o.text);
            return (
              <button
                key={o.id}
                type="button"
                className={`opt ${on ? "on" : ""}`}
                disabled={disabled}
                aria-pressed={on}
                onClick={() => onChange((prev: string[] | undefined) => { const cur = Array.isArray(prev) ? prev : []; return cur.includes(o.text) ? cur.filter((x) => x !== o.text) : [...cur, o.text]; })}
              >
                <span className="checkbox">{on ? "✓" : ""}</span>
                {o.text}
              </button>
            );
          })}
        </div>
      );
    }
    case "matching":
      return <Matching q={question} value={value ?? {}} onChange={onChange} disabled={disabled} />;
    case "ordering":
      return <Ordering q={question} value={value} onChange={onChange} disabled={disabled} />;
    case "drag_classify":
      return <Classify q={question} value={value ?? {}} onChange={onChange} disabled={disabled} />;
    case "fill_blank":
      return <FillBlank q={question} value={value ?? []} onChange={onChange} disabled={disabled} />;
    case "hotspot":
      return <Hotspot q={question} value={Array.isArray(value) ? value : []} onChange={onChange} disabled={disabled} />;
    case "prompt_builder":
      return <PromptBuilder q={question} value={value ?? {}} onChange={onChange} disabled={disabled} />;
    case "canvas_draw":
      return <CanvasDraw q={question} value={value ?? { strokes: 0 }} onChange={onChange} disabled={disabled} />;
    case "sim_train":
      return <SimTrain q={question} value={value ?? {}} onChange={onChange} disabled={disabled} />;
    default:
      return <p className="muted">暂不支持这种题型（{question.type}）。</p>;
  }
}

function Matching({ q, value, onChange, disabled }: { q: Question; value: Record<string, string>; onChange: (v: any) => void; disabled?: boolean }) {
  const { left, right } = q.payload;
  return (
    <div className="match-list">
      {left.map((l: any) => (
        <div className="match-row" key={l.id}>
          <span className="match-left">{l.text}</span>
          <span className="match-arrow">→</span>
          <select
            className="select"
            aria-label={`${l.text} 对应`}
            disabled={disabled}
            value={value[l.text] ?? ""}
            onChange={(e) => onChange({ ...value, [l.text]: e.target.value })}
          >
            <option value="">请选择</option>
            {right.map((r: any) => (
              <option key={r.id} value={r.text}>
                {r.text}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}

function Ordering({ q, value, onChange, disabled }: { q: Question; value: string[] | undefined; onChange: (v: any) => void; disabled?: boolean }) {
  const initial: string[] = useMemo(() => q.payload.items.map((i: any) => i.text), [q.id]);
  const list: string[] = Array.isArray(value) && value.length ? value : initial;
  useEffect(() => {
    if (!Array.isArray(value) || value.length !== initial.length) onChange(initial);
  }, [q.id]);
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <ol className="order-list">
      {list.map((text, i) => (
        <li key={text} className="order-item">
          <span className="order-num">{i + 1}</span>
          <span className="order-text">{text}</span>
          <span className="order-btns">
            <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || i === 0} onClick={() => move(i, -1)} aria-label={`上移 ${text}`}>
              ↑
            </button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || i === list.length - 1} onClick={() => move(i, 1)} aria-label={`下移 ${text}`}>
              ↓
            </button>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Classify({ q, value, onChange, disabled }: { q: Question; value: Record<string, string>; onChange: (v: any) => void; disabled?: boolean }) {
  const { items, categories } = q.payload;
  const set = (item: string, cat: string) => {
    onChange((prev: Record<string, string>) => ({ ...(prev ?? {}), [item]: cat }));
  };
  return (
    <div className="classify">
      <div className="classify-cats">
        {categories.map((c: any) => (
          <div key={c.id} className="classify-cat">
            <span className="cat-title">{c.text}</span>
            <div className="cat-items">
              {items
                .filter((it: any) => value[it.text] === c.text)
                .map((it: any) => (
                  <span key={it.id} className="cat-chip">
                    {it.text}
                  </span>
                ))}
              {items.filter((it: any) => value[it.text] === c.text).length === 0 && <span className="cat-empty">还没有</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="classify-items">
        {items.map((it: any) => (
          <div key={it.id} className="classify-item">
            <span className="ci-text">{it.text}</span>
            <span className="ci-btns">
              {categories.map((c: any) => (
                <button
                  key={c.id}
                  type="button"
                  className={`chip-btn ${value[it.text] === c.text ? "on" : ""}`}
                  disabled={disabled}
                  onClick={() => set(it.text, c.text)}
                >
                  {c.text}
                </button>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FillBlank({ q, value, onChange, disabled }: { q: Question; value: string[]; onChange: (v: any) => void; disabled?: boolean }) {
  const { parts, blanks } = q.payload;
  return (
    <div className="fill-blank">
      {parts.map((part: string, i: number) =>
        i < blanks.length ? (
          <span key={i}>
            {part}
            <select
              className="select select-inline"
              aria-label={`第 ${i + 1} 空`}
              disabled={disabled}
              value={value[i] ?? ""}
              onChange={(e) => {
                const next = [...value];
                next[i] = e.target.value;
                onChange(next);
              }}
            >
              <option value="">?</option>
              {blanks[i].options.map((o: string) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </div>
  );
}

function Hotspot({ q, value, onChange, disabled }: { q: Question; value: string[]; onChange: (v: any) => void; disabled?: boolean }) {
  const { scene, spots } = q.payload;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="hotspot-wrap">
      <div className="hotspot-scene">
        <SceneArt scene={scene} />
        {spots.map((s: any) => {
          const found = value.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              className={`hotspot ${found ? "found" : ""}`}
              style={{ left: `calc(${s.x}% - 18px)`, top: `calc(${s.y}% - 18px)` }}
              disabled={disabled}
              aria-label={found ? `已找到：${s.label}` : `线索位置：${s.label}`}
              onClick={() => !disabled && toggle(s.id)}
            >
              {found ? "✓" : "?"}
            </button>
          );
        })}
      </div>
      <p className="muted small">点一点图片上的圆圈收集线索，再点一次可以取消。已找到 {value.length} / {spots.length} 处。</p>
    </div>
  );
}

function PromptBuilder({ q, value, onChange, disabled }: { q: Question; value: Record<string, string>; onChange: (v: any) => void; disabled?: boolean }) {
  const { intro, slots } = q.payload;
  const followups: { label: string; reply: string }[] = q.payload.followups ?? [];
  const chosen: string[] = Array.isArray((value as any).__followups) ? (value as any).__followups : [];
  const ready = slots.every((s: any) => Boolean(value[s.key]));
  const text = slots.reduce((acc: string, s: any) => acc.replace(`{${s.key}}`, value[s.key] ? `「${value[s.key]}」` : `「___${s.label}___」`), intro);
  return (
    <div className="prompt-builder">
      <div className="prompt-preview">{text}</div>
      {slots.map((s: any) => (
        <div className="pb-row" key={s.key}>
          <span className="pb-label">{s.label}</span>
          <div className="pb-opts">
            {s.options.map((o: any) => (
              <button
                key={o.text}
                type="button"
                className={`word-chip ${value[s.key] === o.text ? "on" : ""}`}
                disabled={disabled}
                onClick={() => onChange({ ...value, [s.key]: o.text })}
              >
                {o.text}
              </button>
            ))}
          </div>
        </div>
      ))}
      {ready && followups.length > 0 && (
        <div className="followup-box">
          <b className="small-title">再追问一句（可以多轮）</b>
          <div className="pb-opts">
            {followups.map((f) => (
              <button
                key={f.label}
                type="button"
                className={`word-chip ${chosen.includes(f.label) ? "on" : ""}`}
                disabled={disabled || chosen.includes(f.label)}
                onClick={() => onChange({ ...value, __followups: [...chosen, f.label] })}
              >
                {f.label}
              </button>
            ))}
          </div>
          {chosen.length > 0 && (
            <div className="follow-turns">
              {chosen.map((c) => {
                const f = followups.find((x) => x.label === c);
                return (
                  <div key={c} className="follow-turn">
                    <span className="ft-q">我：{c}</span>
                    <span className="ft-a">小芽：{f?.reply ?? "好的，我按这个方向再试一试！"}</span>
                  </div>
                );
              })}
            </div>
          )}
          <span className="muted small">提示词工坊不接真实模型：小芽的回复来自规则表，点击追问按钮看看会怎么改。</span>
        </div>
      )}
    </div>
  );
}

function CanvasDraw({ q, value, onChange, disabled }: { q: Question; value: { strokes: number }; onChange: (v: any) => void; disabled?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [msg, setMsg] = useState("按住鼠标或手指，沿着虚线描一描吧！");
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#D8CFC0";
    ctx.lineWidth = 6;
    ctx.setLineDash([10, 10]);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(70, 150);
    ctx.quadraticCurveTo(200, 30, 330, 150);
    ctx.stroke();
    ctx.setLineDash([]);
  }, []);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = ref.current!;
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  };
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    drawing.current = true;
    const { x, y } = pos(e);
    ctx.strokeStyle = "#6C5BC9";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    onChange({ strokes: (value?.strokes ?? 0) + 1 });
    setMsg("画得不错！描完可以点「清除重画」。");
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || disabled) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const end = () => {
    drawing.current = false;
  };
  return (
    <div className="canvas-draw">
      <canvas
        ref={ref}
        width={400}
        height={220}
        className="draw-canvas"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        aria-label="描一描画布"
      />
      <div className="draw-bar">
        <span className="muted small">{msg}（已完成 {value?.strokes ?? 0} 笔）</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={disabled}
          onClick={() => {
            const canvas = ref.current!;
            const ctx = canvas.getContext("2d")!;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            onChange({ strokes: 0 });
            setMsg("已经清除，可以重新描一遍。");
          }}
        >
          清除重画
        </button>
      </div>
    </div>
  );
}

const SAMPLES = [
  { id: 0, kind: "cat", label: "猫", bg: "#FCE9D2", c: { body: "#F2A65A", stripe: "#D9823B", muzzle: "#FFF1DF" } },
  { id: 1, kind: "dog", label: "狗", bg: "#E4F2FB", c: { body: "#E3A96A", ear: "#C98A4E", muzzle: "#FFF1DF", spot: "#C98A4E" } },
  { id: 2, kind: "cat", label: "猫", bg: "#EFEAFB", c: { body: "#A9B1C6", stripe: "#7C849C", muzzle: "#F6F7FB" } },
  { id: 3, kind: "dog", label: "狗", bg: "#FDEEDF", c: { body: "#F1D9B8", ear: "#D9B183", muzzle: "#FFF8EE", spot: "#D9B183" } },
  { id: 4, kind: "cat", label: "猫", bg: "#E3F5EF", c: { body: "#FFF3E2", stripe: "#EBD3B4", muzzle: "#FFFFFF" } },
  { id: 5, kind: "dog", label: "狗", bg: "#FBF1D6", c: { body: "#B9825E", ear: "#96654A", muzzle: "#F7E3CE", spot: "#96654A" } },
  { id: 6, kind: "cat", label: "猫", bg: "#FCEBEF", c: { body: "#6E6A86", stripe: "#4E4A66", muzzle: "#EDE9F5" } },
  { id: 7, kind: "dog", label: "狗", bg: "#EDF1F8", c: { body: "#9DA3B5", ear: "#7B8194", muzzle: "#F1F3F8", spot: "#7B8194" } },
] as const;

function accuracyOf(cats: number, dogs: number): number {
  if (cats === 0 && dogs === 0) return 0;
  if (cats === 0 || dogs === 0) return Math.min(70, 30 + Math.max(cats, dogs) * 3);
  return Math.min(96, 40 + Math.min(cats, dogs) * 10 + (cats + dogs));
}

function SimTrain({ q, value, onChange, disabled }: { q: Question; value: { achieved?: number; selected?: number[] }; onChange: (v: any) => void; disabled?: boolean }) {
  const tests = q.payload.tests ?? 3;
  const selected: number[] = Array.isArray(value.selected) ? value.selected : [0, 1, 2, 3, 4, 5, 6, 7];
  const cats = selected.filter((i) => SAMPLES[i].kind === "cat").length;
  const dogs = selected.filter((i) => SAMPLES[i].kind === "dog").length;
  const accuracy = accuracyOf(cats, dogs);
  const trained = typeof value.achieved === "number";
  const toggle = (i: number) => {
    if (disabled) return;
    const next = selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i];
    onChange({ selected: next, achieved: undefined });
  };
  const truth = ["猫", "狗", "猫"].slice(0, tests);
  return (
    <div className="sim-train">
      <div className="sim-head">
        <div>
          <b>训练数据</b>
          <span className="muted small"> 点一点选择要喂给小芽的图片</span>
        </div>
        <div className="sim-meter">
          <span className="muted small">小芽的准确率</span>
          <b>{trained ? `${value.achieved}%` : `${accuracy}%`}</b>
          <div className="bar">
            <i style={{ width: `${trained ? value.achieved : accuracy}%` }} />
          </div>
          {trained && accuracy !== value.achieved && <span className="muted small">重新开始训练吧</span>}
        </div>
      </div>
      <div className="sim-samples">
        {SAMPLES.map((s) => {
          const on = selected.includes(s.id);
          return (
            <button key={s.id} type="button" className={`sim-sample ${on ? "on" : ""}`} disabled={disabled} aria-pressed={on} onClick={() => toggle(s.id)}>
              <span className="ss-art" style={{ background: s.bg }}>
                {s.kind === "cat" ? <CatArt {...(s.c as any)} /> : <DogArt {...(s.c as any)} />}
              </span>
              <span className="ss-tag">{s.label}</span>
              {on && <span className="ss-check">✓</span>}
            </button>
          );
        })}
      </div>
      <div className="sim-actions">
        <button type="button" className="btn btn-gold" disabled={disabled || selected.length === 0} onClick={() => onChange({ selected, achieved: accuracy })}>
          开始训练
        </button>
        <span className="muted small">
          已喂入 {selected.length} / 8 张 · 猫 {cats} 张 · 狗 {dogs} 张
        </span>
      </div>
      {trained && (
        <div className="sim-results">
          {truth.map((t, i) => {
            const ok = accuracy >= (i < 2 ? 60 : 80);
            return (
              <div key={i} className={`sim-result ${ok ? "ok" : "miss"}`}>
                <b>
                  新{t}
                  {i + 1}号
                </b>
                <span>{ok ? "认对了 ✓" : "认错了 ✗"}</span>
              </div>
            );
          })}
        </div>
      )}
      <p className="muted small">模拟实验：结果来自预设规则模型，用来理解「喂数据 → 训练 → 测试」的过程。</p>
    </div>
  );
}
