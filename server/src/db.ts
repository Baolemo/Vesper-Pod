import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const DEFAULT_PATH = resolve(import.meta.dirname, "..", "data", "vesper.db");

let db: DatabaseSync | null = null;

export function dbPath(): string {
  return process.env.VESPER_DB_PATH ? resolve(process.env.VESPER_DB_PATH) : DEFAULT_PATH;
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS parents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id INTEGER NOT NULL,
  version TEXT NOT NULL,
  agreed_at TEXT NOT NULL,
  items TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS children (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  grade INTEGER NOT NULL DEFAULT 3,
  avatar TEXT NOT NULL DEFAULT 'sprout',
  daily_limit_min INTEGER NOT NULL DEFAULT 30,
  read_aloud INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  age_band TEXT NOT NULL DEFAULT '9-12'
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  owner_type TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS islands (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  scene TEXT NOT NULL,
  tagline TEXT NOT NULL,
  ability TEXT NOT NULL,
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS indicators (
  code TEXT PRIMARY KEY,
  dimension TEXT NOT NULL,
  name TEXT NOT NULL,
  primary_req TEXT NOT NULL,
  sort INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS levels (
  id TEXT PRIMARY KEY,
  island_key TEXT NOT NULL,
  seq INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  knowledge_points TEXT NOT NULL,
  indicators TEXT NOT NULL,
  minutes INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'published',
  steps TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  level_id TEXT NOT NULL,
  step TEXT NOT NULL,
  seq INTEGER NOT NULL,
  type TEXT NOT NULL,
  difficulty INTEGER NOT NULL DEFAULT 1,
  prompt TEXT NOT NULL,
  payload TEXT NOT NULL,
  answer TEXT NOT NULL,
  explanation TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft',
  source_type TEXT NOT NULL DEFAULT 'original',
  island_key TEXT,
  source TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS question_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  payload TEXT NOT NULL,
  answer TEXT NOT NULL,
  explanation TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  level_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  question_version INTEGER NOT NULL,
  step TEXT NOT NULL,
  answer TEXT NOT NULL,
  correct INTEGER NOT NULL,
  idempotency_key TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (child_id, idempotency_key)
);
CREATE TABLE IF NOT EXISTS level_progress (
  child_id INTEGER NOT NULL,
  level_id TEXT NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_progress',
  completed_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (child_id, level_id)
);
CREATE TABLE IF NOT EXISTS star_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  level_id TEXT NOT NULL,
  reason_key TEXT NOT NULL,
  amount INTEGER NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (child_id, level_id, reason_key)
);
CREATE TABLE IF NOT EXISTS wrong_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  question_id TEXT NOT NULL,
  question_version INTEGER NOT NULL,
  last_answer TEXT NOT NULL,
  correct_answer TEXT NOT NULL,
  explanation TEXT NOT NULL,
  wrong_count INTEGER NOT NULL DEFAULT 1,
  retry_count INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  mastered INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (child_id, question_id)
);
CREATE TABLE IF NOT EXISTS badges (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  rule TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS child_badges (
  child_id INTEGER NOT NULL,
  badge_code TEXT NOT NULL,
  earned_at TEXT NOT NULL,
  PRIMARY KEY (child_id, badge_code)
);
CREATE TABLE IF NOT EXISTS learning_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (child_id, day)
);
CREATE TABLE IF NOT EXISTS creative_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  template TEXT NOT NULL,
  title TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS creative_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  data TEXT NOT NULL,
  reason TEXT,
  ai_suggestions TEXT,
  declaration TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS content_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  reviewer TEXT NOT NULL,
  action TEXT NOT NULL,
  comment TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  created_at TEXT NOT NULL,
  started_at TEXT,
  ended_at TEXT,
  allow_self_join INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS room_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6C5BC9',
  sort INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS room_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL,
  group_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL,
  student_token TEXT,
  self_joined INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS game_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  completed INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  insight TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_game_runs_child ON game_runs (child_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_child ON attempts (child_id, created_at);
CREATE INDEX IF NOT EXISTS idx_questions_level ON questions (level_id, seq);
`;

export function getDb(): DatabaseSync {
  if (db) return db;
  const path = dbPath();
  mkdirSync(dirname(path), { recursive: true });
  db = new DatabaseSync(path);
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

const COLUMN_MIGRATIONS: { table: string; column: string; ddl: string }[] = [
  { table: "rooms", column: "allow_self_join", ddl: "allow_self_join INTEGER NOT NULL DEFAULT 1" },
  { table: "room_members", column: "student_token", ddl: "student_token TEXT" },
  { table: "room_members", column: "self_joined", ddl: "self_joined INTEGER NOT NULL DEFAULT 0" },
  { table: "children", column: "age_band", ddl: "age_band TEXT NOT NULL DEFAULT '9-12'" },
];

function migrate(d: DatabaseSync): void {
  for (const m of COLUMN_MIGRATIONS) {
    const cols = d.prepare(`PRAGMA table_info(${m.table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === m.column)) {
      d.exec(`ALTER TABLE ${m.table} ADD COLUMN ${m.ddl}`);
      if (m.table === "children" && m.column === "age_band") {
        d.exec(`UPDATE children SET age_band = CASE WHEN grade <= 2 THEN '6-8' ELSE '9-12' END`);
      }
    }
  }
  d.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_room_members_token ON room_members (student_token)`);
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function tx<T>(fn: () => T): T {
  const d = getDb();
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
