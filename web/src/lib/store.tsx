import { createContext, useContext } from "react";
import type { Child } from "../api";

export interface AppState {
  parent: { id: number; email: string; name: string } | null;
  children: Child[];
  currentChild: Child | null;
  setCurrentChildId: (id: number) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  toast: (msg: string) => void;
  ready: boolean;
}

export const AppCtx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("AppCtx missing");
  return ctx;
}
