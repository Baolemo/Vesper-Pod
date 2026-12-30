import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { useApp } from "../lib/store";
import { StoryScene } from "../components/Scenes";
import { CheckIcon, Spark } from "../components/Icons";
import { ReadButton } from "../components/ReadButton";
import PaintLabModule from "./workshop/PaintLabModule";
import StoryFactoryModule from "./workshop/StoryFactoryModule";
import InventorStudioModule from "./workshop/InventorStudioModule";
import type { OpenedProject } from "./workshop/workshopApi";
import "./workshop/workshop.css";

const TEMPLATES: { key: string; name: string; desc: string }[] = [
  { key: "storybook", name: "我的 AI 绘本", desc: "三格分镜，小芽给建议，我来改" },
  { key: "mathgame", name: "设计数学小游戏", desc: "选规则、数量和挑战形式，预览模板" },
  { key: "english", name: "我的英语情景对话", desc: "选场景和角色，练习预设对话" },
  { key: "paintlab", name: "AI 绘画实验室", desc: "选主体、地点、风格和细节，看画面怎么变（本地模拟）" },
  { key: "storyfactory", name: "AI 故事工厂", desc: "四格故事板，自己改文字，再检查前后逻辑（本地模拟）" },
  { key: "inventor", name: "AI 发明家工作室", desc: "拼「当……就……」规则，测试小管家（本地规则引擎）" },
];

const MODULE_TEMPLATES = ["paintlab", "storyfactory", "inventor"];

interface ProjectBrief {
  id: number;
  template: string;
  title: string;
  data: any;
  updatedAt: string;
  revisions: number;
}

const MATH_RULES = ["点击两张数字卡片，加起来等于 10 就得分", "把圆形、三角形、正方形放进正确的盒子", "猜一猜：AI 报的数比 10 大还是小"];
const EN_SCENES = [
  { key: "school", name: "在学校", lines: ["Hi, I'm Xiao Ya. Nice to meet you!", "Hello! What's your name?", "Let's play a game together."] },
  { key: "museum", name: "在科技馆", lines: ["Look! This robot can talk.", "Wow! Can it sing a song?", "Yes, it can. Let's ask it!"] },
  { key: "home", name: "在家里", lines: ["Good morning, Mum. What's for breakfast?", "Milk and bread. Sit down, please.", "Thank you! It looks yummy."] },
];

export default function Workshop() {
  const { currentChild, toast } = useApp();
  const [projects, setProjects] = useState<ProjectBrief[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [template, setTemplate] = useState("storybook");
  const [role, setRole] = useState("小芽 · 机器人快递员");
  const [scene, setScene] = useState("月球 · 环形山快递站");
  const [goal, setGoal] = useState("把神秘包裹送到小兔子手里");
  const [panels, setPanels] = useState<string[]>(["小芽接到了一个月球快递订单。", "小芽抓着一大把气球，飘呀飘，飞上了月球。", "小兔子回赠了一盒星星饼干，小芽开心地回家了。"]);
  const [activePanel, setActivePanel] = useState(0);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [chosen, setChosen] = useState("");
  const [reason, setReason] = useState("");
  const [declaration, setDeclaration] = useState("小芽提供了建议，我选择并修改了故事，最后的故事由我决定。");
  const [mathRule, setMathRule] = useState(MATH_RULES[0]);
  const [mathCount, setMathCount] = useState(10);
  const [mathMode, setMathMode] = useState("闯关挑战");
  const [enScene, setEnScene] = useState("school");
  const [revisions, setRevisions] = useState<{ revision: number; reason: string; createdAt: string }[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [title, setTitle] = useState("小芽的月球快递");
  const [openedProject, setOpenedProject] = useState<OpenedProject | null>(null);

  const loadProjects = useCallback(async () => {
    if (!currentChild) return;
    try {
      setProjects(await api<ProjectBrief[]>(`/api/children/${currentChild.id}/projects`));
    } catch {
      setProjects([]);
    }
  }, [currentChild]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const resetForm = (tpl: string) => {
    setTemplate(tpl);
    setProjectId(null);
    setOpenedProject(null);
    setSuggestions([]);
    setChosen("");
    setReason("");
    setRevisions([]);
    if (tpl === "storybook") setTitle("小芽的月球快递");
    if (tpl === "mathgame") setTitle("我的数学小游戏");
    if (tpl === "english") setTitle("我的英语情景对话");
    if (tpl === "paintlab") setTitle("我的 AI 画作");
    if (tpl === "storyfactory") setTitle("我的 AI 故事");
    if (tpl === "inventor") setTitle("我的小发明");
  };

  const buildData = () => {
    if (template === "storybook") return { role, scene, goal, panels, chosen };
    if (template === "mathgame") return { rule: mathRule, count: mathCount, mode: mathMode };
    return { scene: enScene };
  };

  const askAI = async () => {
    if (!currentChild) return;
    setAiBusy(true);
    try {
      const res = await api<{ suggestions: string[]; declaration: string; source: string }>("/api/ai/creative-draft", {
        method: "POST",
        body: { childId: currentChild.id, template, role, scene, goal },
      });
      setSuggestions(res.suggestions);
      setDeclaration(res.declaration);
      toast(res.source === "model" ? "小芽（真实模型）给了三个建议" : "小芽（演示模式）给了三个建议");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "获取建议失败，可以继续自己创作");
    } finally {
      setAiBusy(false);
    }
  };

  const applySuggestion = (s: string) => {
    setChosen(s);
    if (template === "storybook") {
      const next = [...panels];
      next[1] = s;
      setPanels(next);
      setActivePanel(1);
    }
    toast("已把建议放进第 2 格，你可以继续修改");
  };

  const save = async () => {
    if (!currentChild) return;
    setSaveBusy(true);
    try {
      const body = { template, title, data: buildData(), reason: reason || "修改并保存", aiSuggestions: suggestions, declaration };
      if (projectId) {
        const res = await api<{ revision: number }>(`/api/projects/${projectId}`, { method: "PATCH", body });
        toast(`已保存为第 ${res.revision} 版`);
      } else {
        const res = await api<{ id: number }>(`/api/children/${currentChild.id}/projects`, { method: "POST", body });
        setProjectId(res.id);
        toast("作品已保存，后续修改会保留历史版本");
      }
      setReason("");
      await loadProjects();
      if (projectId) await openProject(projectId);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "保存失败");
    } finally {
      setSaveBusy(false);
    }
  };

  const openProject = async (id: number) => {
    try {
      const p = await api<any>(`/api/projects/${id}`);
      setProjectId(p.id);
      setTemplate(p.template);
      setTitle(p.title);
      if (MODULE_TEMPLATES.includes(p.template)) {
        setOpenedProject({
          id: p.id,
          template: p.template,
          title: p.title,
          data: p.data ?? {},
          revisions: Array.isArray(p.revisions) ? p.revisions : [],
        });
        return;
      }
      setOpenedProject(null);
      setRevisions(p.revisions.map((r: any) => ({ revision: r.revision, reason: r.reason, createdAt: r.createdAt })));
      const d = p.data ?? {};
      if (p.template === "storybook") {
        setRole(d.role ?? role);
        setScene(d.scene ?? scene);
        setGoal(d.goal ?? goal);
        setPanels(Array.isArray(d.panels) && d.panels.length === 3 ? d.panels : panels);
        setChosen(d.chosen ?? "");
        setDeclaration(p.revisions[0]?.declaration || declaration);
      } else if (p.template === "mathgame") {
        setMathRule(d.rule ?? MATH_RULES[0]);
        setMathCount(d.count ?? 10);
        setMathMode(d.mode ?? "闯关挑战");
      } else {
        setEnScene(d.scene ?? "school");
      }
      setSuggestions(p.revisions[0]?.aiSuggestions ?? []);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "作品加载失败");
    }
  };

  if (!currentChild) return null;

  const isModule = MODULE_TEMPLATES.includes(template);
  const moduleKey = `${template}-${openedProject ? openedProject.id : "new"}`;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="crumb"><b>创作岛 · 创客工坊</b> / {currentChild.nickname}</p>
          <h1>和小芽一起，把想法做出来</h1>
        </div>
        <div className="head-chips">
          <span className="pill rose">创造责任力</span>
          <span className="pill mint">Mock 模式也可完整使用</span>
        </div>
      </div>

      <div className="tabs-row" role="tablist" aria-label="选择创作模板">
        {TEMPLATES.map((t) => (
          <button key={t.key} type="button" className={`tab-chip ${template === t.key ? "on" : ""}`} onClick={() => resetForm(t.key)}>
            {t.name}
          </button>
        ))}
      </div>

      {isModule ? (
        <>
          {template === "paintlab" && (
            <PaintLabModule key={moduleKey} childId={currentChild.id} project={openedProject} defaultTitle="我的 AI 画作" onSaved={(id) => { setProjectId(id); void loadProjects(); }} toast={toast} />
          )}
          {template === "storyfactory" && (
            <StoryFactoryModule key={moduleKey} childId={currentChild.id} project={openedProject} defaultTitle="我的 AI 故事" onSaved={(id) => { setProjectId(id); void loadProjects(); }} toast={toast} />
          )}
          {template === "inventor" && (
            <InventorStudioModule key={moduleKey} childId={currentChild.id} project={openedProject} defaultTitle="我的小发明" onSaved={(id) => { setProjectId(id); void loadProjects(); }} toast={toast} />
          )}
        </>
      ) : (
      <div className="create-layout">
        <div className="card create-main">
          {template === "storybook" && (
            <>
              <div className="scene-frame">
                <StoryScene n={activePanel + 1} />
              </div>
              <div className="scene-caption">
                <span className="cap-tag">第 {activePanel + 1} 格</span>
                <input className="input input-bare" value={panels[activePanel]} onChange={(e) => { const next = [...panels]; next[activePanel] = e.target.value; setPanels(next); }} aria-label={`第 ${activePanel + 1} 格文字`} />
              </div>
              <div className="scene-tabs">
                {[0, 1, 2].map((i) => (
                  <button key={i} type="button" className={`scene-tab ${activePanel === i ? "on" : ""}`} onClick={() => setActivePanel(i)}>
                    <span className="st-num">0{i + 1}</span>
                    <span className="st-main">
                      <b>{["出发", "奇遇", "回家"][i]}</b>
                      <span>{panels[i]}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {template === "mathgame" && (
            <div className="game-preview">
              <p className="kicker">游戏预览（固定安全模板）</p>
              <h2>{mathRule}</h2>
              <div className="game-board" aria-label="游戏预览">
                {Array.from({ length: Math.min(8, mathCount) }).map((_, i) => (
                  <span key={i} className="game-card" style={{ background: ["#EDE8FB", "#DDF3EC", "#FCEFD4", "#E3F0FD"][i % 4] }}>
                    {i + 1}
                  </span>
                ))}
              </div>
              <div className="chips">
                <span className="chip lav">题目数量 {mathCount}</span>
                <span className="chip mint">挑战形式 {mathMode}</span>
                <span className="chip">由确定性模板生成 · 不执行模型代码</span>
              </div>
              <p className="muted small">规则和数量由你决定，小芽只负责按模板呈现。发布前需要自己检查，并请老师或家长看一看。</p>
            </div>
          )}

          {template === "english" && (
            <div className="dialogue-preview">
              <p className="kicker">情景对话（预设脚本）</p>
              <h2>{EN_SCENES.find((s) => s.key === enScene)?.name}</h2>
              {EN_SCENES.find((s) => s.key === enScene)?.lines.map((line, i) => (
                <div key={i} className={`dialogue-line ${i % 2 === 0 ? "me" : "sprout"}`}>
                  <span className="dl-who">{i % 2 === 0 ? currentChild.nickname : "小芽"}</span>
                  <p>{line}</p>
                  <ReadButton text={line} enabled={currentChild.readAloud} label="🔊" />
                </div>
              ))}
              <p className="muted small">可以先跟着读一遍，再试着自己说一句新的。语音朗读可以在家长中心关闭。</p>
            </div>
          )}
        </div>

        <aside className="card side-panel wizard">
          <p className="kicker">创作向导</p>
          <h2>{title}</h2>
          <div className="field">
            <label htmlFor="proj-title">作品标题</label>
            <input id="proj-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} />
          </div>

          {template === "storybook" && (
            <>
              <div className="field-row">
                <div className="field">
                  <label>主角</label>
                  <input className="input" value={role} onChange={(e) => setRole(e.target.value)} />
                </div>
                <div className="field">
                  <label>场景</label>
                  <input className="input" value={scene} onChange={(e) => setScene(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label>目标</label>
                <input className="input" value={goal} onChange={(e) => setGoal(e.target.value)} />
              </div>
              <div className="field">
                <label>小芽的三个建议（选一个放进第 2 格）</label>
                <button className="btn btn-ghost btn-sm btn-block" type="button" disabled={aiBusy} onClick={askAI}>
                  {aiBusy ? "小芽正在想…" : "让小芽给三个建议"}
                </button>
                <div className="suggests">
                  {suggestions.map((s) => (
                    <button key={s} type="button" className={`suggest ${chosen === s ? "on" : ""}`} onClick={() => applySuggestion(s)}>
                      <span className="radio" />
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {template === "mathgame" && (
            <>
              <div className="field">
                <label>游戏规则</label>
                <div className="suggests">
                  {MATH_RULES.map((r) => (
                    <button key={r} type="button" className={`suggest ${mathRule === r ? "on" : ""}`} onClick={() => setMathRule(r)}>
                      <span className="radio" />
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>题目数量</label>
                  <select className="select" value={mathCount} onChange={(e) => setMathCount(Number(e.target.value))}>
                    {[5, 8, 10, 12].map((n) => (<option key={n} value={n}>{n} 题</option>))}
                  </select>
                </div>
                <div className="field">
                  <label>挑战形式</label>
                  <select className="select" value={mathMode} onChange={(e) => setMathMode(e.target.value)}>
                    {["闯关挑战", "限时挑战", "亲子对战"].map((m) => (<option key={m} value={m}>{m}</option>))}
                  </select>
                </div>
              </div>
            </>
          )}

          {template === "english" && (
            <div className="field">
              <label>场景</label>
              <div className="suggests">
                {EN_SCENES.map((s) => (
                  <button key={s.key} type="button" className={`suggest ${enScene === s.key ? "on" : ""}`} onClick={() => setEnScene(s.key)}>
                    <span className="radio" />
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="reason">我为什么这样改？</label>
            <textarea id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="写下你的想法，比如：因为小芽很坚持……" />
          </div>

          <div className="co-declare">
            <CheckIcon size={14} color="#1F6C63" />
            <div>
              <b>AI 协作声明</b>
              <textarea className="declaration-input" value={declaration} onChange={(e) => setDeclaration(e.target.value)} aria-label="AI 协作声明" />
            </div>
          </div>

          <div className="wizard-actions">
            <button className="btn btn-gold" type="button" disabled={saveBusy} onClick={save}>
              {saveBusy ? "保存中…" : projectId ? "保存新版本" : "保存作品"}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => toast("作品预览就是左侧的画面，可以切换分镜查看")}>预览作品</button>
          </div>

          {revisions.length > 0 && (
            <div className="versions">
              {revisions.slice(0, 8).map((r, i) => (
                <div className="ver-row" key={r.revision}>
                  <b>v{r.revision}</b> · {new Date(r.createdAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} · {r.reason}
                  {i === 0 && <span className="now">当前</span>}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
      )}

      <div className="panel projects-panel">
        <div className="panel-head">
          <h3>我的作品</h3>
          <span>共 {projects.length} 件 · 作品会保留历史版本</span>
        </div>
        {projects.length === 0 ? (
          <p className="muted">还没有保存的作品。选一个模板开始吧！</p>
        ) : (
          <div className="project-grid">
            {projects.map((p) => (
              <button key={p.id} type="button" className={`project-card ${projectId === p.id ? "on" : ""}`} onClick={() => openProject(p.id)}>
                <Spark size={16} color="#6C5BC9" />
                <b>{p.title}</b>
                <span>{TEMPLATES.find((t) => t.key === p.template)?.name} · {p.revisions} 个版本</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
