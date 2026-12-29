import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { SproutMark, CheckIcon, Spark } from "../components/Icons";

interface Group {
  id: number;
  name: string;
  color: string;
  members: { id: number; nickname: string; completed: boolean; selfJoined?: boolean }[];
}
interface Room {
  id: number;
  code: string;
  name: string;
  status: "waiting" | "active" | "ended";
  allowSelfJoin: boolean;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  groups: Group[];
  totals: { members: number; completed: number };
}

export default function Teacher() {
  const [teacher, setTeacher] = useState<{ id: number; email: string; name: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api<{ teacher: any }>("/api/teacher/me")
      .then((r) => setTeacher(r.teacher))
      .catch(() => setTeacher(null))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <div className="boot">正在打开教师端…</div>;
  if (!teacher) return <TeacherLogin onLogin={setTeacher} />;
  return <TeacherConsole teacher={teacher} onLogout={() => setTeacher(null)} />;
}

function TeacherLogin({ onLogin }: { onLogin: (t: any) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const r =
        mode === "login"
          ? await api<{ teacher: any }>("/api/teacher/login", { method: "POST", body: { email, password } })
          : await api<{ teacher: any }>("/api/teacher/register", { method: "POST", body: { email, password, name } });
      onLogin(r.teacher);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-login">
      <div className="card auth-card">
        <div className="brand" style={{ marginBottom: 14 }}>
          <span className="brand-mark"><SproutMark /></span>
          <span className="brand-text"><strong>启明舱</strong><small>教师端 · 课堂合作挑战</small></span>
        </div>
        <div className="seg auth-seg">
          <button type="button" className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setError(""); }}>教师登录</button>
          <button type="button" className={mode === "register" ? "on" : ""} onClick={() => { setMode("register"); setError(""); }}>注册教师账号</button>
        </div>
        {mode === "register" && (
          <div className="field">
            <label htmlFor="t-name">教师称呼</label>
            <input id="t-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：王老师" />
          </div>
        )}
        <div className="field">
          <label htmlFor="t-email">邮箱</label>
          <input id="t-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="t-password">密码</label>
          <input id="t-password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="至少 8 位" />
        </div>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-purple btn-lg btn-block" type="button" disabled={busy} onClick={submit}>
          {busy ? "请稍候…" : mode === "login" ? "进入教师端" : "注册并进入"}
        </button>
        <p className="auth-admin-link"><Link to="/">← 返回家长端</Link></p>
      </div>
    </div>
  );
}

function statusLabel(s: string) {
  return s === "active" ? "进行中" : s === "ended" ? "已结束" : "等待开始";
}

function TeacherConsole({ teacher, onLogout }: { teacher: any; onLogout: () => void }) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<Room | null>(null);
  const [newName, setNewName] = useState("三年级 AI 素养合作课");
  const [groupCount, setGroupCount] = useState(4);
  const [toastMsg, setToastMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [memberGroup, setMemberGroup] = useState<number | "">("");

  const notify = (m: string) => {
    setToastMsg(m);
    window.setTimeout(() => setToastMsg(""), 2400);
  };

  const loadRooms = useCallback(async () => {
    try {
      const list = await api<Room[]>("/api/teacher/rooms");
      setRooms(list);
      setSelected((prev) => (prev ? list.find((r) => r.id === prev.id) ?? prev : null));
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "加载失败");
    }
  }, []);

  useEffect(() => {
    void loadRooms();
    const t = window.setInterval(() => void loadRooms(), 8000);
    return () => window.clearInterval(t);
  }, [loadRooms]);

  const createRoom = async () => {
    setBusy(true);
    try {
      const room = await api<Room>("/api/teacher/rooms", { method: "POST", body: { name: newName, groupCount } });
      setSelected(room);
      await loadRooms();
      notify(`已创建房间，房间码 ${room.code}`);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "创建失败");
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn: () => Promise<Room | void>, okMsg: string) => {
    try {
      const room = await fn();
      if (room) setSelected(room);
      await loadRooms();
      notify(okMsg);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "操作失败");
    }
  };

  const addMember = async () => {
    if (!selected) return;
    const gid = memberGroup || selected.groups[0]?.id;
    if (!memberName.trim() || !gid) return notify("请填写学生昵称并选择小组");
    await act(
      () => api<Room>(`/api/teacher/rooms/${selected.id}/members`, { method: "POST", body: { nickname: memberName.trim(), groupId: gid } }).then(() => undefined),
      `已把「${memberName.trim()}」加入小组`,
    );
    setMemberName("");
    await loadRooms();
    const r = await api<Room>(`/api/teacher/rooms/${selected.id}`);
    setSelected(r);
  };

  return (
    <div className="admin-shell">
      <header className="admin-bar">
        <div className="brand">
          <span className="brand-mark"><SproutMark /></span>
          <span className="brand-text"><strong>启明舱</strong><small>教师端 · 课堂合作挑战</small></span>
        </div>
        <div className="admin-bar-right">
          <span className="muted small">{teacher.name}</span>
          <Link className="btn btn-ghost btn-sm" to="/admin">内容后台</Link>
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={async () => {
              await api("/api/teacher/logout", { method: "POST" }).catch(() => undefined);
              onLogout();
            }}
          >
            退出
          </button>
        </div>
      </header>

      <main className="page">
        <div className="page-head">
          <div>
            <p className="crumb"><b>教师端</b> / 课堂合作挑战</p>
            <h1>一起完成 AI 探险任务</h1>
          </div>
          <div className="head-chips">
            <span className="pill mint">去游戏化 · 不向学生收费 · 无广告</span>
          </div>
        </div>

        <div className="teacher-layout">
          <aside className="panel">
            <div className="panel-head">
              <h3>新建课堂房间</h3>
            </div>
            <div className="field">
              <label htmlFor="room-name">课堂名称</label>
              <input id="room-name" className="input" value={newName} maxLength={30} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="room-groups">分组数量</label>
              <select id="room-groups" className="select" value={groupCount} onChange={(e) => setGroupCount(Number(e.target.value))}>
                {[2, 3, 4, 5, 6].map((n) => (<option key={n} value={n}>{n} 个小组</option>))}
              </select>
            </div>
            <button className="btn btn-purple btn-block" type="button" disabled={busy} onClick={createRoom}>{busy ? "创建中…" : "创建房间并生成房间码"}</button>

            <div className="divider" />
            <div className="panel-head"><h3>我的课堂</h3><span>{rooms.length} 个</span></div>
            <div className="room-list">
              {rooms.length === 0 && <p className="muted small">还没有课堂房间，先创建一个吧。</p>}
              {rooms.map((r) => (
                <button key={r.id} type="button" className={`room-item ${selected?.id === r.id ? "on" : ""}`} onClick={() => setSelected(r)}>
                  <b>{r.name}</b>
                  <span>房间码 {r.code} · {statusLabel(r.status)} · {r.totals.completed}/{r.totals.members} 完成</span>
                </button>
              ))}
            </div>
          </aside>

          <section className="panel">
            {!selected ? (
              <div className="empty-card">
                <Spark size={26} color="#B7A8F5" />
                <h2>选择或创建一个课堂房间</h2>
                <p className="muted small">房间码可以发给学生，用于在教室大屏上查看进度。</p>
              </div>
            ) : (
              <>
                <div className="room-head">
                  <div>
                    <p className="kicker">房间 {selected.code}</p>
                    <h2>{selected.name}</h2>
                    <p className="muted small">状态：{statusLabel(selected.status)} · 共 {selected.totals.members} 人，已完成 {selected.totals.completed} 人</p>
                  </div>
                  <div className="room-actions">
                    {selected.status === "waiting" && (
                      <button className="btn btn-gold btn-sm" type="button" onClick={() => act(() => api<Room>(`/api/teacher/rooms/${selected.id}/start`, { method: "POST" }), "课堂已开始")}>开始</button>
                    )}
                    {selected.status === "active" && (
                      <button className="btn btn-ghost btn-sm" type="button" onClick={() => act(() => api<Room>(`/api/teacher/rooms/${selected.id}/end`, { method: "POST" }), "课堂已结束")}>结束</button>
                    )}
                    {selected.status === "ended" && (
                      <button className="btn btn-ghost btn-sm" type="button" onClick={() => act(() => api<Room>(`/api/teacher/rooms/${selected.id}/start`, { method: "POST" }), "已重新开始")}>重新开始</button>
                    )}
                  </div>
                </div>

                <div className="room-join-box">
                  <label className="join-toggle">
                    <input
                      type="checkbox"
                      checked={selected.allowSelfJoin}
                      onChange={(e) =>
                        act(
                          () => api<Room>(`/api/teacher/rooms/${selected.id}`, { method: "PATCH", body: { allowSelfJoin: e.target.checked } }),
                          e.target.checked ? "已开启学生自助加入" : "已关闭学生自助加入",
                        )
                      }
                    />
                    <span>允许学生自助加入</span>
                  </label>
                  <code>{window.location.origin}/join?code={selected.code}</code>
                </div>

                <div className="add-member">
                  <input className="input input-sm" value={memberName} maxLength={12} placeholder="学生昵称（勿填真实姓名）" onChange={(e) => setMemberName(e.target.value)} aria-label="学生昵称" />
                  <select className="select input-sm" value={memberGroup} onChange={(e) => setMemberGroup(e.target.value === "" ? "" : Number(e.target.value))} aria-label="选择小组">
                    <option value="">选择小组</option>
                    {selected.groups.map((g) => (<option key={g.id} value={g.id}>{g.name}</option>))}
                  </select>
                  <button className="btn btn-gold btn-sm" type="button" onClick={addMember}>添加学生</button>
                </div>

                <div className="room-groups">
                  {selected.groups.map((g) => {
                    const done = g.members.filter((m) => m.completed).length;
                    return (
                      <div key={g.id} className="room-group" style={{ borderTopColor: g.color }}>
                        <div className="rg-head">
                          <b>{g.name}</b>
                          <span className="muted small">{done} / {g.members.length} 完成</span>
                        </div>
                        <div className="bar"><i style={{ width: `${g.members.length ? (done / g.members.length) * 100 : 0}%`, background: g.color }} /></div>
                        <div className="rg-members">
                          {g.members.length === 0 && <span className="muted small">还没有学生</span>}
                          {g.members.map((m) => (
                            <div key={m.id} className={`rg-member ${m.completed ? "done" : ""}`}>
                              <button
                                type="button"
                                className="member-check"
                                aria-pressed={m.completed}
                                title={m.completed ? "点击取消完成" : "标记为已完成"}
                                onClick={() =>
                                  act(
                                    () => api<Room>(`/api/teacher/rooms/${selected.id}/members/${m.id}`, { method: "PATCH", body: { completed: !m.completed } }),
                                    m.completed ? `已取消「${m.nickname}」的完成标记` : `「${m.nickname}」已完成任务`,
                                  )
                                }
                              >
                                {m.completed ? <CheckIcon size={12} /> : ""}
                              </button>
                              <span className="rg-name">{m.nickname}</span>
                              {m.selfJoined && <span className="self-tag">自助加入</span>}
                              <button
                                type="button"
                                className="member-del"
                                title="移除"
                                onClick={() => act(() => api<Room>(`/api/teacher/rooms/${selected.id}/members/${m.id}`, { method: "DELETE" }), `已移除「${m.nickname}」`)}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="muted small">提示：教师端只记录昵称与完成情况，不收集真实姓名；本页面不向学生收费、不展示广告，不进入家庭版学生端导航。</p>
              </>
            )}
          </section>
        </div>
      </main>

      <div className={`toast ${toastMsg ? "show" : ""}`} role="status"><span>{toastMsg}</span></div>
    </div>
  );
}
