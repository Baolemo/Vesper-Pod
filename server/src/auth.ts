import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getDb, nowIso } from "./db.ts";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const calc = scryptSync(password, parts[1], 64);
  const expect = Buffer.from(parts[2], "hex");
  return calc.length === expect.length && timingSafeEqual(calc, expect);
}

export const SESSION_COOKIE = "vp_session";
export const ADMIN_COOKIE = "vp_admin";
export const TEACHER_COOKIE = "vp_teacher";
const SESSION_DAYS = 30;

export type SessionType = "parent" | "admin" | "teacher";

export function createSession(ownerType: SessionType, ownerId: number): string {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000).toISOString();
  getDb().prepare(`INSERT INTO sessions (token, owner_type, owner_id, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`).run(token, ownerType, ownerId, expires, nowIso());
  return token;
}

export function destroySession(token: string): void {
  getDb().prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}

export interface SessionOwner {
  type: SessionType;
  id: number;
}

export function resolveSession(token: string | undefined, type: SessionType): SessionOwner | null {
  if (!token) return null;
  const row = getDb().prepare(`SELECT owner_type, owner_id, expires_at FROM sessions WHERE token = ?`).get(token) as
    | { owner_type: string; owner_id: number; expires_at: string }
    | undefined;
  if (!row) return null;
  if (row.owner_type !== type) return null;
  if (row.expires_at < nowIso()) {
    destroySession(token);
    return null;
  }
  return { type, id: row.owner_id };
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function cookieHeader(name: string, value: string, maxAgeSeconds: number): string {
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

/* ---- 简易内存限流（敏感接口） ---- */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

export function resetRateLimits(): void {
  buckets.clear();
}
