import type { FolderKind } from '@shared/filing/decide';
import type { SqlDatabase } from './sql';

export interface FolderRecord {
  id: number;
  label: string;
  kind: FolderKind;
  directory: string;
  createdAt: number;
}

export interface MaterialRecord {
  id: number;
  fileName: string;
  originPath: string;
  currentPath: string;
  extension: string;
  status: 'pending' | 'filed';
  stayReason: string | null;
  folderId: number | null;
  sizeBytes: number;
}

interface FolderRow {
  id: number;
  label: string;
  kind: FolderKind;
  directory: string;
  created_at: number;
}

interface MaterialRowDb {
  id: number;
  file_name: string;
  origin_path: string;
  current_path: string;
  extension: string;
  status: 'pending' | 'filed';
  stay_reason: string | null;
  folder_id: number | null;
  size_bytes: number;
}

export class FilingRepository {
  constructor(private readonly db: SqlDatabase) {}

  getPreference(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM preference WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  setPreference(key: string, value: string): void {
    this.db.prepare('INSERT INTO preference (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
  }

  listFolders(): FolderRecord[] {
    const rows = this.db.prepare('SELECT id, label, kind, directory, created_at FROM archive_folder ORDER BY created_at, id').all() as FolderRow[];
    return rows.map(toFolder);
  }

  getFolder(id: number): FolderRecord | null {
    const row = this.db.prepare('SELECT id, label, kind, directory, created_at FROM archive_folder WHERE id = ?').get(id) as FolderRow | undefined;
    return row ? toFolder(row) : null;
  }

  insertFolder(label: string, kind: FolderKind, directory: string, createdAt: number): FolderRecord {
    const result = this.db.prepare('INSERT INTO archive_folder (label, kind, directory, created_at) VALUES (?, ?, ?, ?)').run(label, kind, directory, createdAt);
    const id = Number(result.lastInsertRowid);
    return { id, label, kind, directory, createdAt };
  }

  priorCounts(exceptMaterialId: number): Record<string, number> {
    const rows = this.db
      .prepare('SELECT label, COUNT(DISTINCT material_id) AS n FROM label_observation WHERE material_id != ? GROUP BY label')
      .all(exceptMaterialId) as Array<{ label: string; n: number }>;
    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.label] = Number(row.n);
    }
    return counts;
  }

  observe(materialId: number, label: string, createdAt: number): void {
    this.db
      .prepare('INSERT INTO label_observation (material_id, label, created_at) VALUES (?, ?, ?) ON CONFLICT(material_id, label) DO NOTHING')
      .run(materialId, label, createdAt);
  }

  findMaterialAt(filePath: string): { originPath: string; stayReason: string | null } | null {
    const row = this.db
      .prepare(
        'SELECT origin_path, stay_reason FROM material WHERE current_path = ? OR origin_path = ? ORDER BY id DESC LIMIT 1'
      )
      .get(filePath, filePath) as { origin_path: string; stay_reason: string | null } | undefined;
    return row ? { originPath: row.origin_path, stayReason: row.stay_reason } : null;
  }

  findMaterialByKey(pathKey: string): MaterialRecord | null {
    const row = this.db.prepare('SELECT * FROM material WHERE path_key = ?').get(pathKey) as MaterialRowDb | undefined;
    return row ? toMaterial(row) : null;
  }

  insertMaterial(input: {
    fileName: string;
    originPath: string;
    pathKey: string;
    extension: string;
    sizeBytes: number;
    now: number;
  }): MaterialRecord {
    const result = this.db
      .prepare(
        `INSERT INTO material (file_name, origin_path, current_path, path_key, extension, size_bytes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .run(input.fileName, input.originPath, input.originPath, input.pathKey, input.extension, input.sizeBytes, input.now, input.now);
    const id = Number(result.lastInsertRowid);
    return {
      id,
      fileName: input.fileName,
      originPath: input.originPath,
      currentPath: input.originPath,
      extension: input.extension,
      status: 'pending',
      stayReason: null,
      folderId: null,
      sizeBytes: input.sizeBytes
    };
  }

  getMaterial(id: number): MaterialRecord | null {
    const row = this.db.prepare('SELECT * FROM material WHERE id = ?').get(id) as MaterialRowDb | undefined;
    return row ? toMaterial(row) : null;
  }

  setCurrentPath(id: number, currentPath: string): void {
    this.db.prepare('UPDATE material SET current_path = ? WHERE id = ?').run(currentPath, id);
  }

  markFiled(id: number, folderId: number, currentPath: string, now: number): void {
    this.db
      .prepare(`UPDATE material SET status = 'filed', folder_id = ?, current_path = ?, stay_reason = NULL, updated_at = ? WHERE id = ?`)
      .run(folderId, currentPath, now, id);
  }

  markStay(id: number, reason: string, now: number): void {
    this.db.prepare(`UPDATE material SET status = 'pending', stay_reason = ?, updated_at = ? WHERE id = ?`).run(reason, now, id);
  }

  insertRound(round: {
    id: number;
    startedAt: number;
    finishedAt: number;
    scanned: number;
    filed: number;
    stayed: number;
    failed: number;
    dryRun: boolean;
  }): void {
    this.db
      .prepare(
        'INSERT INTO agent_round (id, started_at, finished_at, scanned, filed, stayed, failed, dry_run) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        round.id,
        round.startedAt,
        round.finishedAt,
        round.scanned,
        round.filed,
        round.stayed,
        round.failed,
        round.dryRun ? 1 : 0
      );
  }

  insertPreview(input: {
    roundId: number;
    fileName: string;
    action: string;
    folderLabel: string;
    reason: string;
    createdAt: number;
  }): void {
    this.db
      .prepare(
        `INSERT INTO round_preview (round_id, file_name, action, folder_label, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(input.roundId, input.fileName, input.action, input.folderLabel, input.reason, input.createdAt);
  }

  insertMove(input: {
    roundId: number;
    materialId: number;
    folderId: number;
    folderLabel: string;
    outcome: 'hit' | 'created';
    fromPath: string;
    toPath: string;
    createdAt: number;
  }): void {
    this.db
      .prepare(
        `INSERT INTO agent_log (round_id, material_id, folder_id, folder_label, outcome, from_path, to_path, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(input.roundId, input.materialId, input.folderId, input.folderLabel, input.outcome, input.fromPath, input.toPath, input.createdAt);
  }

  insertTrace(roundId: number, materialId: number, kind: string, detail: string, createdAt: number): void {
    this.db.prepare('INSERT INTO tool_trace (round_id, material_id, kind, detail, created_at) VALUES (?, ?, ?, ?, ?)').run(roundId, materialId, kind, detail, createdAt);
  }

  listMoves(): Array<{ id: number; folderLabel: string; outcome: 'hit' | 'created'; fromPath: string; toPath: string; createdAt: number }> {
    const rows = this.db.prepare('SELECT id, folder_label, outcome, from_path, to_path, created_at FROM agent_log ORDER BY id').all() as Array<{
      id: number;
      folder_label: string;
      outcome: 'hit' | 'created';
      from_path: string;
      to_path: string;
      created_at: number;
    }>;
    return rows.map((row) => ({
      id: row.id,
      folderLabel: row.folder_label,
      outcome: row.outcome,
      fromPath: row.from_path,
      toPath: row.to_path,
      createdAt: row.created_at
    }));
  }

  listTraces(): Array<{ detail: string }> {
    return this.db.prepare('SELECT detail FROM tool_trace').all() as Array<{ detail: string }>;
  }
}

function toFolder(row: FolderRow): FolderRecord {
  return { id: row.id, label: row.label, kind: row.kind, directory: row.directory, createdAt: row.created_at };
}

function toMaterial(row: MaterialRowDb): MaterialRecord {
  return {
    id: row.id,
    fileName: row.file_name,
    originPath: row.origin_path,
    currentPath: row.current_path,
    extension: row.extension,
    status: row.status,
    stayReason: row.stay_reason,
    folderId: row.folder_id,
    sizeBytes: Number(row.size_bytes)
  };
}
