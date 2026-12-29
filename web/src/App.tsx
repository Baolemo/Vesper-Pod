import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { api, type Child } from "./api";
import { AppCtx, useApp, type AppState } from "./lib/store";
import { SproutMark, Spark } from "./components/Icons";
import Login from "./pages/Login";
import Home from "./pages/Home";
import MapPage from "./pages/Map";
import Level from "./pages/Level";
import Wrong from "./pages/Wrong";
import Report from "./pages/Report";
import Workshop from "./pages/Workshop";
import Admin from "./pages/Admin";
import Teacher from "./pages/Teacher";
import Join from "./pages/Join";
import Play from "./pages/Play";
import Challenges from "./pages/Challenges";

const CHILD_KEY = "vesper.currentChild";

function readStoredChild(): number | null {
  try {
    const v = localStorage.getItem(CHILD_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}

function Shell() {
  const [parent, setParent] = useState<AppState["parent"]>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [currentChildId, setCurrentChildIdState] = useState<number | null>(readStoredChild());
  const [ready, setReady] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);
  const location = useLocation();

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(""), 2600);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api<{ parent: any; children: Child[] }>("/api/auth/me");
      setParent(me.parent);
      setChildren(me.children);
      setCurrentChildIdState((prev) => {
        if (prev && me.children.some((c) => c.id === prev)) return prev;
        return me.children[0]?.id ?? null;
      });
    } catch {
      setParent(null);
      setChildren([]);
    } finally {
      setReady(true);
    }
  }, []);

  const standalone = location.pathname.startsWith("/admin") || location.pathname.startsWith("/teacher") || location.pathname.startsWith("/join") || location.pathname.startsWith("/play");

  useEffect(() => {
    if (standalone) {
      setReady(true);
      return;
    }
    void refresh();
  }, [refresh, standalone]);

  useEffect(() => {
    if (currentChildId) {
      try {
        localStorage.setItem(CHILD_KEY, String(currentChildId));
      } catch {
        /* ignore */
      }
    }
  }, [currentChildId]);

  const setCurrentChildId = useCallback((id: number) => setCurrentChildIdState(id), []);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setParent(null);
    setChildren([]);
  }, []);

  const currentChild = useMemo(() => children.find((c) => c.id === currentChildId) ?? null, [children, currentChildId]);

  const state: AppState = { parent, children, currentChild, setCurrentChildId, refresh, logout, toast, ready };

  return (
    <AppCtx.Provider value={state}>
      {standalone ? (
        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route path="/teacher" element={<Teacher />} />
          <Route path="/join" element={<Join />} />
          <Route path="/play" element={<Play />} />
          <Route path="/play/challenge/:gameId" element={<Challenges />} />
        </Routes>
      ) : !ready ? (
        <div className="boot">正在打开启明舱…</div>
      ) : !parent ? (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <>
          <TopBar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/level/:id" element={<Level />} />
            <Route path="/wrong" element={<Wrong />} />
            <Route path="/report" element={<Report />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <MobileTabBar />
        </>
      )}
      <div className={`toast ${toastMsg ? "show" : ""}`} role="status" aria-live="polite">
        <Spark size={14} />
        <span>{toastMsg}</span>
      </div>
    </AppCtx.Provider>
  );
}

function TopBar() {
  const { children, currentChild, setCurrentChildId, logout, parent } = useContextApp();
  const [stars, setStars] = useState<number | null>(null);
  useEffect(() => {
    if (!currentChild) return;
    api<any>(`/api/children/${currentChild.id}/map`)
      .then((m) => setStars(m.stars))
      .catch(() => setStars(null));
  }, [currentChild]);
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" to="/" aria-label="启明舱首页">
          <span className="brand-mark">
            <SproutMark />
          </span>
          <span className="brand-text">
            <strong>启明舱</strong>
            <small>VESPER POD</small>
          </span>
        </Link>
        <nav className="tabs" aria-label="主导航">
          <NavLink to="/" end>
            探索首页
          </NavLink>
          <NavLink to="/map">探险地图</NavLink>
          <NavLink to="/play">小游戏</NavLink>
          <NavLink to="/workshop">创作工坊</NavLink>
          <NavLink to="/wrong">错题本</NavLink>
          <NavLink to="/report">成长档案</NavLink>
        </nav>
        <div className="topbar-right">
          {currentChild && (
            <span className="spark-pill" title="星火">
              <Spark size={15} color="#F0A94A" />
              {stars ?? "·"} 星火
            </span>
          )}
          {children.length > 0 && (
            <select
              className="child-select"
              aria-label="切换孩子"
              value={currentChild?.id ?? ""}
              onChange={(e) => setCurrentChildId(Number(e.target.value))}
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nickname} · {c.grade} 年级
                </option>
              ))}
            </select>
          )}
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => logout()} title={parent?.name}>
            退出
          </button>
        </div>
      </div>
    </header>
  );
}

function MobileTabBar() {
  return (
    <nav className="mobile-tabbar" aria-label="移动端导航">
      <NavLink to="/" end>
        首页
      </NavLink>
      <NavLink to="/map">地图</NavLink>
      <NavLink to="/workshop">工坊</NavLink>
      <NavLink to="/report">档案</NavLink>
    </nav>
  );
}

function useContextApp(): AppState {
  return useApp();
}
