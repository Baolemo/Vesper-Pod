import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { SproutMark, Spark, CheckIcon } from "../components/Icons";

interface RoomInfo {
  name: string;
  code: string;
  status: "waiting" | "active" | "ended";
  allowSelfJoin: boolean;
  groups: { id: number; name: string; color: string }[];
  totals: { members: number; completed: number };
}

interface MeView {
  room: { code: string; name: string; status: "waiting" | "active" | "ended" };
  me: { id: number; nickname: string; completed: boolean };
  group: { id: number; name: string; color: string; members: { id: number; nickname: string; completed: boolean }[]; completed: number; total: number };
}

const tokenKey = (code: string) => `vesper.join.${code}`;

function readSavedToken(code: string): string {
  try {
    return localStorage.getItem(tokenKey(code)) ?? "";
  } catch {
    return "";
  }
}

function saveToken(code: string, token: string) {
  try {
    localStorage.setItem(tokenKey(code), token);
  } catch {
    /* ignore */
  }
}

export default function Join() {
  const [code, setCode] = useState("");
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [me, setMe] = useState<MeView | null>(null);
  const [stage, setStage] = useState<"code" | "nickname" | "challenge">("code");
  const [nickname, setNickname] = useState("");
  const [groupId, setGroupId] = useState<number | "">("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const openRoom = useCallback(async (rawCode: string) => {
    const c = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(c)) {
      setError("房间码是 4 位字母或数字，请看看老师投屏上的房间码");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const info = await api<RoomInfo>(`/api/room/${c}`);
      setRoom(info);
      const saved = readSavedToken(info.code);
      if (saved) {
        try {
          const view = await api<MeView>(`/api/room/${info.code}/me?token=${encodeURIComponent(saved)}`);
          setMe(view);
          setStage("challenge");
          return;
        } catch {
          /* 旧凭证失效，重新加入 */
        }
      }
      if (info.status === "ended") {
        setError("这节课堂已经结束啦，谢谢你的参与");
        return;
      }
      if (!info.allowSelfJoin) {
        setError("老师暂时关闭了自助加入，请举手告诉老师");
        return;
      }
      setGroupId(info.groups[0]?.id ?? "");
      setStage("nickname");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "没有找到这个房间码，请检查一下是不是输错了");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    if (!q) return;
    setCode(q);
    void openRoom(q);
  }, [openRoom]);

  const refreshMe = useCallback(async () => {
    if (!room) return;
    const token = readSavedToken(room.code);
    if (!token) return;
    try {
      const view = await api<MeView>(`/api/room/${room.code}/me?token=${encodeURIComponent(token)}`);
      setMe(view);
    } catch {
      /* 轮询失败时忽略，下次再试 */
    }
  }, [room]);

  useEffect(() => {
    if (stage !== "challenge" || !room) return;
    const t = window.setInterval(() => void refreshMe(), 5000);
    return () => window.clearInterval(t);
  }, [stage, room, refreshMe]);

  const joinNow = async () => {
    if (!room) return;
    const nick = nickname.trim();
    if (!nick) return setError("请先写上你的昵称（不要填真实姓名）");
    setBusy(true);
    setError("");
    try {
      const r = await api<{ studentToken: string }>(`/api/room/${room.code}/join`, { method: "POST", body: { nickname: nick, groupId: groupId || undefined } });
      saveToken(room.code, r.studentToken);
      const view = await api<MeView>(`/api/room/${room.code}/me?token=${encodeURIComponent(r.studentToken)}`);
      setMe(view);
      setStage("challenge");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "加入失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  };

  const complete = async () => {
    if (!room) return;
    const token = readSavedToken(room.code);
    setBusy(true);
    setError("");
    try {
      const view = await api<MeView>(`/api/room/${room.code}/me/complete`, { method: "POST", body: { token } });
      setMe(view);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "操作失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  };

  const backToCode = () => {
    setStage("code");
    setRoom(null);
    setMe(null);
    setNickname("");
    setError("");
  };

  return (
    <div className="join-wrap">
      <div className="card join-card">
        <div className="brand" style={{ marginBottom: 14 }}>
          <span className="brand-mark"><SproutMark /></span>
          <span className="brand-text"><strong>启明舱</strong><small>课堂合作挑战 · 学生加入</small></span>
        </div>

        {stage === "code" && (
          <>
            <h2>输入房间码，加入挑战</h2>
            <p className="muted small">房间码是老师投屏上的 4 位字母或数字。</p>
            <div className="field">
              <label htmlFor="join-code">房间码</label>
              <input
                id="join-code"
                className="input join-code-input"
                value={code}
                maxLength={4}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="例如 ABCD"
                onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); setError(""); }}
                onKeyDown={(e) => e.key === "Enter" && void openRoom(code)}
              />
            </div>
            {error && <div className="form-error">{error}</div>}
            <button className="btn btn-purple btn-lg btn-block" type="button" disabled={busy} onClick={() => void openRoom(code)}>
              {busy ? "正在查找…" : "下一步"}
            </button>
          </>
        )}

        {stage === "nickname" && room && (
          <>
            <h2>{room.name}</h2>
            <p className="muted small">房间码 {room.code} · {room.status === "active" ? "课堂进行中" : "等待开始"}</p>
            <div className="field">
              <label htmlFor="join-nick">我的昵称（请不要填写真实姓名）</label>
              <input
                id="join-nick"
                className="input"
                value={nickname}
                maxLength={12}
                placeholder="例如：小满"
                onChange={(e) => { setNickname(e.target.value); setError(""); }}
                onKeyDown={(e) => e.key === "Enter" && void joinNow()}
              />
            </div>
            <div className="field">
              <label htmlFor="join-group">选择我的小组</label>
              <select id="join-group" className="select" value={groupId} onChange={(e) => setGroupId(e.target.value === "" ? "" : Number(e.target.value))}>
                {room.groups.map((g) => (<option key={g.id} value={g.id}>{g.name}</option>))}
              </select>
            </div>
            {error && <div className="form-error">{error}</div>}
            <button className="btn btn-purple btn-lg btn-block" type="button" disabled={busy} onClick={() => void joinNow()}>
              {busy ? "正在加入…" : "开始我的挑战 →"}
            </button>
            <p className="auth-admin-link"><button type="button" className="link-btn" onClick={backToCode}>← 换一个房间码</button></p>
          </>
        )}

        {stage === "challenge" && me && (
          <>
            <p className="kicker">我的挑战 · {me.room.code}</p>
            <h2>{me.room.name}</h2>
            <div className="join-me">
              <span className="join-avatar"><Spark size={18} color="#F0A94A" /></span>
              <div>
                <b>{me.me.nickname}</b>
                <span className="muted small"> · {me.group.name}</span>
              </div>
            </div>
            <div className="join-group-card" style={{ borderTopColor: me.group.color }}>
              <div className="rg-head">
                <b>{me.group.name}</b>
                <span className="muted small">{me.group.completed} / {me.group.total} 完成</span>
              </div>
              <div className="bar"><i style={{ width: `${me.group.total ? (me.group.completed / me.group.total) * 100 : 0}%`, background: me.group.color }} /></div>
              <div className="rg-members">
                {me.group.members.map((m) => (
                  <div key={m.id} className={`rg-member ${m.completed ? "done" : ""}`}>
                    <span className="member-check">{m.completed ? <CheckIcon size={12} /> : ""}</span>
                    <span className="rg-name">{m.nickname}{m.id === me.me.id ? "（我）" : ""}</span>
                  </div>
                ))}
              </div>
            </div>
            {me.room.status === "ended" ? (
              <p className="join-done-note">这节课堂已经结束啦，谢谢你的参与！</p>
            ) : me.me.completed ? (
              <p className="join-done-note">太棒啦，你已完成挑战！等老师看看小组的进度吧。</p>
            ) : (
              <button className="btn btn-gold btn-lg btn-block" type="button" disabled={busy} onClick={() => void complete()}>
                {busy ? "正在提交…" : "我完成了 ✨"}
              </button>
            )}
            {error && <div className="form-error">{error}</div>}
            <p className="auth-admin-link"><button type="button" className="link-btn" onClick={backToCode}>← 换一个房间码</button></p>
          </>
        )}
      </div>
    </div>
  );
}
