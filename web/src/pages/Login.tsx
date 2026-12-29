import { useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { useApp } from "../lib/store";
import { Mascot, SproutMark } from "../components/Icons";
import IslandArt from "../components/IslandArt";

export default function Login() {
  const { refresh } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("parent@demo.local");
  const [password, setPassword] = useState("Demo1234!");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await api("/api/auth/login", { method: "POST", body: { email, password } });
      } else {
        if (!consent) {
          setError("需要勾选同意儿童个人信息保护规则才能注册");
          setBusy(false);
          return;
        }
        await api("/api/auth/register", { method: "POST", body: { email, password, name, consent } });
      }
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "操作失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-art">
        <div className="auth-brand">
          <span className="brand-mark">
            <SproutMark />
          </span>
          <span className="brand-text">
            <strong>启明舱</strong>
            <small>VESPER POD · 玩懂 AI 的六岛探险</small>
          </span>
        </div>
        <h1>和孩子一起，<br />在岛上玩懂 AI</h1>
        <p className="auth-sub">6 座主题岛 · 36 个互动实验 · 对标《中小学生人工智能素养框架（2026年版）》</p>
        <div className="auth-island">
          <IslandArt />
        </div>
        <div className="auth-mascot">
          <Mascot size={120} />
        </div>
      </div>

      <div className="auth-panel">
        <div className="card auth-card">
          <div className="seg auth-seg">
            <button type="button" className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setError(""); }}>
              家长登录
            </button>
            <button type="button" className={mode === "register" ? "on" : ""} onClick={() => { setMode("register"); setError(""); }}>
              注册账号
            </button>
          </div>
          <h2>{mode === "login" ? "欢迎回来" : "创建家长账号"}</h2>
          <p className="muted small">仅家长创建账号；孩子只使用昵称和预设头像，不收集真实姓名与学校。</p>

          {mode === "register" && (
            <div className="field">
              <label htmlFor="name">家长称呼</label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：小满妈妈" autoComplete="name" />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">邮箱</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="password">密码</label>
            <input
              id="password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="至少 8 位"
            />
          </div>
          {mode === "register" && (
            <label className="consent-line">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>我是孩子的监护人，已阅读并同意《儿童个人信息保护规则》：仅收集昵称与学习记录，可随时导出或删除。</span>
            </label>
          )}
          {error && <div className="form-error">{error}</div>}
          <button className="btn btn-gold btn-lg auth-submit" type="button" disabled={busy} onClick={submit}>
            {busy ? "请稍候…" : mode === "login" ? "进入启明舱" : "注册并进入"}
          </button>
          {mode === "login" && <p className="muted small auth-hint">演示账号：parent@demo.local / Demo1234!</p>}
          <p className="auth-admin-link"><Link className="play-entry" to="/play">先和小芽玩小游戏 →</Link></p>
          <p className="auth-admin-link">
            <Link to="/admin">内容管理员入口 →</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
