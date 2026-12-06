import type { SqlDatabase } from './sql';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS preference (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS archive_folder (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('builtin', 'specific')),
  directory TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS label_observation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  label TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (material_id, label)
);
CREATE TABLE IF NOT EXISTS material (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name TEXT NOT NULL,
  origin_path TEXT NOT NULL,
  current_path TEXT NOT NULL,
  path_key TEXT NOT NULL UNIQUE,
  extension TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  folder_id INTEGER REFERENCES archive_folder(id),
  status TEXT NOT NULL CHECK (status IN ('pending', 'filed')),
  stay_reason TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_round (
  id INTEGER PRIMARY KEY,
  started_at INTEGER NOT NULL,
  finished_at INTEGER NOT NULL,
  scanned INTEGER NOT NULL,
  filed INTEGER NOT NULL,
  stayed INTEGER NOT NULL,
  failed INTEGER NOT NULL,
  dry_run INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS round_preview (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  round_id INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  action TEXT NOT NULL,
  folder_label TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  round_id INTEGER NOT NULL,
  material_id INTEGER,
  folder_id INTEGER,
  folder_label TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('hit', 'created')),
  from_path TEXT NOT NULL,
  to_path TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tool_trace (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  round_id INTEGER NOT NULL,
  material_id INTEGER,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`;

const REQUIRED = [
  'meta',
  'preference',
  'archive_folder',
  'label_observation',
  'material',
  'agent_round',
  'agent_log',
  'tool_trace',
  'round_preview'
];

export function applyMigrations(db: SqlDatabase): void {
  db.exec(SCHEMA);
  const columns = db.prepare('PRAGMA table_info(agent_round)').all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === 'dry_run')) {
    db.exec('ALTER TABLE agent_round ADD COLUMN dry_run INTEGER NOT NULL DEFAULT 0');
  }
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING').run('version', '1');
}

export function assertSchema(db: SqlDatabase): void {
  const rows = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>;
  const names = new Set(rows.map((row) => row.name));
  if (names.has('preset')) {
    throw new Error('数据库结构不匹配');
  }
  for (const name of REQUIRED) {
    if (!names.has(name)) {
      throw new Error('数据库结构不匹配');
    }
  }
}
