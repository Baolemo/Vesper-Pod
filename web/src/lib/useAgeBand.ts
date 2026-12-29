import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { readStoredChildId } from "./challenges";
import { normalizeBand, readLocalBand, writeLocalBand, type AgeBand } from "./ageBand";

interface BandState {
  band: AgeBand;
  child: { id: number; name: string } | null;
}

let state: BandState = { band: readLocalBand(), child: null };
let lastResolve = 0;
let resolving = false;
const listeners = new Set<(s: BandState) => void>();

function emit(next: Partial<BandState>) {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn(state));
}

async function resolveChildBand(): Promise<void> {
  if (resolving || Date.now() - lastResolve < 1500) return;
  const childId = readStoredChildId();
  if (!childId) return;
  resolving = true;
  lastResolve = Date.now();
  try {
    const me = await api<{ children: { id: number; nickname: string; ageBand?: string }[] }>("/api/auth/me");
    const child = me.children.find((c) => c.id === childId);
    if (child) {
      const band = normalizeBand(child.ageBand);
      emit({ child: { id: child.id, name: child.nickname }, ...(band ? { band } : {}) });
    }
  } catch {
    /* 未登录：游客模式，只使用本地阶段 */
  } finally {
    resolving = false;
  }
}

export function refreshAgeBand(): void {
  lastResolve = 0;
  void resolveChildBand();
}

export function useAgeBand() {
  const [snap, setSnap] = useState<BandState>(state);
  useEffect(() => {
    const fn = (s: BandState) => setSnap({ ...s });
    listeners.add(fn);
    void resolveChildBand();
    return () => {
      listeners.delete(fn);
    };
  }, []);

  const choose = useCallback(async (band: AgeBand) => {
    writeLocalBand(band);
    emit({ band });
    if (state.child) {
      try {
        await api(`/api/children/${state.child.id}`, { method: "PATCH", body: { ageBand: band } });
      } catch {
        /* 静默降级：只保留本地选择 */
      }
    }
  }, []);

  return { band: snap.band, child: snap.child, choose };
}
