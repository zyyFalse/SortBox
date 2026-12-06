import type { DashboardState, MaterialRow, MoveRow, RoundMoveRow, RoundPreviewRow, RoundRow } from '@shared/types/api';
import type { SqlDatabase } from '../storage/sqlite/sql';

/** 组装主界面状态。故意不读取 tool_trace。 */
export function buildDashboard(db: SqlDatabase, notice = ''): DashboardState {
  const watch = text(db, 'watch_dir');
  const archive = text(db, 'archive_root');
  const pending = db.prepare(`SELECT COUNT(*) AS n FROM material WHERE status = 'pending'`).get() as { n: number };
  const folders = db.prepare('SELECT COUNT(*) AS n FROM archive_folder').get() as { n: number };
  const rounds = db
    .prepare('SELECT id, started_at, scanned, filed, stayed, failed, dry_run FROM agent_round ORDER BY id DESC LIMIT 8')
    .all() as Array<{ id: number; started_at: number; scanned: number; filed: number; stayed: number; failed: number; dry_run: number }>;
  return {
    ready: Boolean(watch && archive),
    notice,
    pendingCount: Number(pending.n),
    folderCount: Number(folders.n),
    watchDir: watch ?? '',
    archiveRoot: archive ?? '',
    dryRun: text(db, 'dry_run') === '1',
    watching: false,
    progress: { running: false, done: 0, total: 0, fileName: '' },
    rounds: rounds.map((row) => ({
      id: row.id,
      startedAt: row.started_at,
      scanned: row.scanned,
      filed: row.filed,
      stayed: row.stayed,
      failed: row.failed,
      dryRun: Number(row.dry_run) === 1
    }))
  };
}

export function listMaterials(db: SqlDatabase, status: 'pending' | 'filed' | 'all', keyword: string): MaterialRow[] {
  const like = `%${keyword}%`;
  const sql =
    status === 'all'
      ? `SELECT m.id, m.file_name, m.current_path, m.status, m.stay_reason, m.size_bytes, f.label AS folder_label
         FROM material m LEFT JOIN archive_folder f ON f.id = m.folder_id
         WHERE m.file_name LIKE ? ORDER BY m.id DESC`
      : `SELECT m.id, m.file_name, m.current_path, m.status, m.stay_reason, m.size_bytes, f.label AS folder_label
         FROM material m LEFT JOIN archive_folder f ON f.id = m.folder_id
         WHERE m.status = ? AND m.file_name LIKE ? ORDER BY m.id DESC`;
  const rows =
    status === 'all'
      ? (db.prepare(sql).all(like) as MaterialDb[])
      : (db.prepare(sql).all(status, like) as MaterialDb[]);
  return rows.map(toRow);
}

export function listRounds(db: SqlDatabase): RoundRow[] {
  const rows = db
    .prepare('SELECT id, started_at, scanned, filed, stayed, failed, dry_run FROM agent_round ORDER BY id DESC')
    .all() as Array<{ id: number; started_at: number; scanned: number; filed: number; stayed: number; failed: number; dry_run: number }>;
  return rows.map((row) => ({
    id: row.id,
    startedAt: row.started_at,
    scanned: row.scanned,
    filed: row.filed,
    stayed: row.stayed,
    failed: row.failed,
    dryRun: Number(row.dry_run) === 1
  }));
}

export function listMoves(db: SqlDatabase): MoveRow[] {
  const rows = db
    .prepare('SELECT id, folder_label, outcome, from_path, to_path, created_at FROM agent_log ORDER BY id DESC')
    .all() as Array<{ id: number; folder_label: string; outcome: 'hit' | 'created'; from_path: string; to_path: string; created_at: number }>;
  return rows.map((row) => ({
    id: row.id,
    folderLabel: row.folder_label,
    outcome: row.outcome,
    fromPath: row.from_path,
    toPath: row.to_path,
    createdAt: row.created_at
  }));
}

export function listRoundMoves(db: SqlDatabase, roundId: number): RoundMoveRow[] {
  const rows = db
    .prepare(
      `SELECT l.id, COALESCE(m.file_name, '') AS file_name, l.outcome, l.from_path, l.to_path
       FROM agent_log l LEFT JOIN material m ON m.id = l.material_id
       WHERE l.round_id = ? ORDER BY l.id`
    )
    .all(roundId) as Array<{ id: number; file_name: string; outcome: 'hit' | 'created'; from_path: string; to_path: string }>;
  return rows.map((row) => ({
    id: row.id,
    fileName: row.file_name,
    outcome: row.outcome,
    fromPath: row.from_path,
    toPath: row.to_path
  }));
}

export function listRoundPreview(db: SqlDatabase, roundId: number): RoundPreviewRow[] {
  const rows = db
    .prepare(
      `SELECT id, file_name, action, folder_label, reason FROM round_preview WHERE round_id = ? ORDER BY id`
    )
    .all(roundId) as Array<{ id: number; file_name: string; action: string; folder_label: string; reason: string }>;
  return rows.map((row) => ({
    id: row.id,
    fileName: row.file_name,
    action: row.action,
    folderLabel: row.folder_label,
    reason: row.reason
  }));
}

export function getRound(db: SqlDatabase, id: number): RoundRow | null {
  const row = db.prepare('SELECT id, started_at, scanned, filed, stayed, failed, dry_run FROM agent_round WHERE id = ?').get(id) as
    | { id: number; started_at: number; scanned: number; filed: number; stayed: number; failed: number; dry_run: number }
    | undefined;
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    startedAt: row.started_at,
    scanned: row.scanned,
    filed: row.filed,
    stayed: row.stayed,
    failed: row.failed,
    dryRun: Number(row.dry_run) === 1
  };
}

function text(db: SqlDatabase, key: string): string | null {
  const row = db.prepare('SELECT value FROM preference WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

interface MaterialDb {
  id: number;
  file_name: string;
  current_path: string;
  status: 'pending' | 'filed';
  stay_reason: string | null;
  folder_label: string | null;
  size_bytes: number;
}

function toRow(row: MaterialDb): MaterialRow {
  return {
    id: row.id,
    fileName: row.file_name,
    currentPath: row.current_path,
    status: row.status,
    stayReason: row.stay_reason,
    folderLabel: row.folder_label,
    sizeBytes: Number(row.size_bytes)
  };
}
