import { useState } from "react";
import { ApiError } from "../../api";
import {
  STORY_OPTIONS,
  STORY_SLOTS,
  STORY_SLOT_NAMES,
  buildStory,
  checkStoryLogic,
  defaultSpec,
  describeSpec,
  normalizeFrames,
  normalizeSpec,
  type StoryFrame,
  type StoryResult,
  type StorySpec,
} from "../../lib/storyFactory";
import { fetchWorkshopProject, revisionTime, saveWorkshopProject, type OpenedProject, type WorkshopRevision } from "./workshopApi";

interface Props {
  childId: number;
  project: OpenedProject | null;
  defaultTitle: string;
  onSaved: (id: number) => void;
  toast: (msg: string) => void;
}

const DECLARATION = "故事骨架由本地规则生成，文字由我自己修改。";

export default function StoryFactoryModule({ childId, project, defaultTitle, onSaved, toast }: Props) {
  const [spec, setSpec] = useState<StorySpec>(() => normalizeSpec(project?.data?.spec));
  const [frames, setFrames] = useState<StoryFrame[] | null>(() => normalizeFrames(project?.data?.frames));
  const [iconSet, setIconSet] = useState<string[]>(() => (Array.isArray(project?.data?.iconSet) ? project.data.iconSet : []));
  const [result, setResult] = useState<StoryResult | null>(null);
  const [focusIdx, setFocusIdx] = useState<number | null>(null);
  const [title, setTitle] = useState(project?.title ?? defaultTitle);
  const [reason, setReason] = useState("");
  const [projectId, setProjectId] = useState<number | null>(project?.id ?? null);
  const [revisions, setRevisions] = useState<WorkshopRevision[]>(project?.revisions ?? []);
  const [busy, setBusy] = useState(false);

  const generate = (next: StorySpec) => {
    const built = buildStory(next);
    setFrames(built.frames);
    setIconSet(built.iconSet);
    setResult(null);
    setFocusIdx(null);
    toast("故事板生成好了，可以逐格修改文字");
  };

  const editFrame = (i: number, patch: Partial<StoryFrame>) => {
    setFrames((prev) => (prev ? prev.map((f, k) => (k === i ? { ...f, ...patch } : f)) : prev));
    setResult(null);
  };

  const changeEnding = () => {
    const order = STORY_OPTIONS.ending.map((o) => o.id);
    const nextEnding = order[(order.indexOf(spec.ending) + 1) % order.length];
    const next = { ...spec, ending: nextEnding };
    setSpec(next);
    generate(next);
  };

  const check = () => {
    if (!frames) {
      toast("先点「生成故事板」，再检查前后逻辑");
      return;
    }
    const r = checkStoryLogic(frames);
    setResult(r);
    if (r.ok) setFocusIdx(null);
    toast(r.ok ? "前后逻辑都通顺啦" : `发现 ${r.issues.length} 处要改一改`);
  };

  const save = async () => {
    if (!frames) {
      toast("先生成故事板再保存");
      return;
    }
    const r = checkStoryLogic(frames);
    setResult(r);
    if (!r.ok) {
      toast(`还有 ${r.issues.length} 处要改一改，改好再保存`);
      return;
    }
    setBusy(true);
    try {
      const res = await saveWorkshopProject({
        childId,
        projectId,
        template: "storyfactory",
        title: title.trim() || defaultTitle,
        data: { spec, frames, iconSet },
        reason: reason.trim() || "我自己改过的故事",
        declaration: DECLARATION,
      });
      setProjectId(res.id);
      setReason("");
      const fresh = await fetchWorkshopProject(res.id);
      setRevisions(fresh.revisions);
      onSaved(res.id);
      toast(`已保存为第 ${res.revision} 版`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "保存失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  };

  const restore = (rev: WorkshopRevision) => {
    const back = normalizeFrames(rev.data?.frames);
    if (!back) {
      toast("这一版里没有找到故事板");
      return;
    }
    setFrames(back);
    setSpec(normalizeSpec(rev.data?.spec));
    setIconSet(Array.isArray(rev.data?.iconSet) ? rev.data.iconSet : []);
    setResult(null);
    setFocusIdx(null);
    toast(`已恢复到 v${rev.revision}，改完可以再保存新版本`);
  };

  return (
    <div className="ws-module">
      <div className="card ws-stage">
        <div className="ws-head">
          <div>
            <h2>AI 故事工厂</h2>
            <p>选好四个要素，故事板先由规则搭出骨架，文字你自己改。</p>
          </div>
          <span className="ws-sim"><i />本地模拟生成 · 不是真实 AI 写的故事</span>
        </div>

        <div>
          {STORY_SLOTS.map((slot) => (
            <div className="ws-option-row" key={slot}>
              <span className="ws-option-name">{STORY_SLOT_NAMES[slot]}</span>
              <div className="ws-chips">
                {STORY_OPTIONS[slot].map((o) => (
                  <button key={o.id} type="button" className={`ws-chip ${spec[slot] === o.id ? "on" : ""}`} onClick={() => setSpec((s) => ({ ...s, [slot]: o.id }))}>
                    {o.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="ws-say">{describeSpec(spec)}</p>

        <div className="ws-actions">
          <button className="btn btn-purple" type="button" onClick={() => generate(spec)}>生成故事板</button>
          <button className="btn btn-ghost" type="button" onClick={check}>检查前后逻辑</button>
        </div>

        {!frames ? (
          <div className="ws-empty">还没有故事板。选好四个要素后点「生成故事板」，会得到开场 / 遇到问题 / 想办法 / 结尾四格。</div>
        ) : (
          <div className="ws-frames">
            {frames.map((f, i) => (
              <div key={i} className={`ws-frame ${focusIdx === i ? "focus" : ""}`}>
                <div className="ws-frame-head">
                  <span className="ws-no">{i + 1}</span>
                  <span>第 {i + 1} 格 · {iconLabel(iconSet[i])}</span>
                </div>
                <input
                  className="input"
                  value={f.title}
                  maxLength={16}
                  aria-label={`第 ${i + 1} 格小标题`}
                  onChange={(e) => editFrame(i, { title: e.target.value })}
                />
                <textarea
                  className="input"
                  value={f.text}
                  aria-label={`第 ${i + 1} 格正文`}
                  onChange={(e) => editFrame(i, { text: e.target.value })}
                />
                <span className="ws-frame-meta">
                  {f.fate ? `这一格找到：${f.fate}` : f.need ? `这一格用到：${f.need}` : `主角：${f.hero}`}
                </span>
              </div>
            ))}
          </div>
        )}

        {result && (
          result.ok ? (
            <div className="ws-result ok">前后逻辑都通顺：主角没换人，用到的东西前面都找到了，结尾也把问题解决了。</div>
          ) : (
            <div className="ws-result bad">
              <b>还有 {result.issues.length} 处要改一改：</b>
              {result.issues.map((iss, k) => (
                <div className="ws-issue" key={`${iss.rule}-${iss.frameIndex}-${k}`}>
                  <span><b>第 {iss.frameIndex + 1} 格</b> · {iss.reason}</span>
                  <button className="chip lav" type="button" onClick={() => setFocusIdx(iss.frameIndex)}>改这一格</button>
                </div>
              ))}
              <div className="ws-actions" style={{ marginTop: 10 }}>
                <button className="btn btn-ghost btn-sm" type="button" onClick={changeEnding}>换一个结局</button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => generate(spec)}>重新生成</button>
              </div>
            </div>
          )
        )}
      </div>

      <aside className="card ws-side">
        <div className="ws-field">
          <label htmlFor="sf-title">作品标题</label>
          <input id="sf-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} />
        </div>

        <div className="ws-field">
          <label htmlFor="sf-reason">我为什么这样改？</label>
          <textarea id="sf-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="比如：我把小芽改得更勇敢了一点…" />
        </div>

        <div className="ws-actions">
          <button className="btn btn-gold" type="button" disabled={busy} onClick={save}>
            {busy ? "保存中…" : projectId ? "保存新版本" : "保存我的故事"}
          </button>
        </div>

        <div className="ws-declare">
          <textarea value={DECLARATION} readOnly aria-label="AI 协作声明" />
        </div>
        <p className="ws-note">故事的四格骨架由本地固定规则搭出，正文由你自己写和改，没有调用真实模型。</p>

        {revisions.length > 0 && (
          <div className="ws-field">
            <label>历史版本</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {[...revisions].sort((a, b) => b.revision - a.revision).slice(0, 6).map((v) => (
                <div key={v.revision} className="ws-ver">
                  <b>v{v.revision}</b>
                  <span>{revisionTime(v.createdAt)} · {v.reason}</span>
                  <button type="button" onClick={() => restore(v)}>恢复这一版</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function iconLabel(icon: string | undefined): string {
  if (!icon) return "分镜";
  if (icon === "start") return "开场画面";
  if (icon === "fix") return "想办法的画面";
  if (icon.startsWith("problem-")) return "遇到问题的画面";
  if (icon.startsWith("ending-")) return "结尾画面";
  return "分镜";
}
