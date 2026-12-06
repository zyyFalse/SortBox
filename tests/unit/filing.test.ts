import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { decideFiling } from '@shared/filing/decide';
import { describe, expect, it } from 'vitest';
import { MoveGate } from '../../src/main/agent/gate';
import type { FilingDecider, FilingOutcome } from '../../src/main/agent/filingAgent';
import { buildDashboard } from '../../src/main/app/readModel';
import { dataDirFromUserData, pathKey } from '../../src/main/core/paths';
import { FilingService } from '../../src/main/filing/FilingService';
import { Database } from '../../src/main/storage/sqlite/Database';
import { FilingRepository } from '../../src/main/storage/sqlite/FilingRepository';
import { openNodeSqlite } from '../../src/main/storage/sqlite/nodeFallback';

function localDecider(): FilingDecider {
  return {
    decide(input): Promise<FilingOutcome> {
      return Promise.resolve({ ...decideFiling(input), traces: [] });
    }
  };
}

async function tempDir(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'filing-'));
}

describe('storage', () => {
  it('migrates twice and refuses the reference data directory', () => {
    const userData = path.join(path.parse(process.cwd()).root, 'Users', 'demo', 'AppData', 'Roaming', 'SortboxFork');
    const dir = dataDirFromUserData(userData);
    expect(dir.toLowerCase().includes(`${path.sep}sortbox${path.sep}sortbox`)).toBe(false);
    expect(() => dataDirFromUserData(path.join(userData, '..', 'Sortbox', 'sortbox'))).toThrow(/参考实现/);
    const dbPath = path.join(dir, 'filing.db');
    const first = new Database(':memory:');
    first.close();
    const fileDb = new Database(dbPath);
    const again = new Database(dbPath);
    const names = again.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>;
    const tableNames = names.map((row) => row.name);
    expect(tableNames).toContain('archive_folder');
    expect(tableNames).toContain('label_observation');
    expect(tableNames).not.toContain('preset');
    fileDb.close();
    again.close();
  });

  it('adds dry_run and round_preview to an existing database', async () => {
    const root = await tempDir();
    const dbPath = path.join(root, 'old.db');
    const old = openNodeSqlite(dbPath);
    old.exec(`
      CREATE TABLE agent_round (
        id INTEGER PRIMARY KEY,
        started_at INTEGER NOT NULL,
        finished_at INTEGER NOT NULL,
        scanned INTEGER NOT NULL,
        filed INTEGER NOT NULL,
        stayed INTEGER NOT NULL,
        failed INTEGER NOT NULL
      );
      CREATE TABLE material (id INTEGER PRIMARY KEY, file_name TEXT NOT NULL);
      INSERT INTO agent_round (id, started_at, finished_at, scanned, filed, stayed, failed)
      VALUES (1, 1, 2, 3, 1, 2, 0);
    `);
    old.close();
    const db = new Database(dbPath);
    const columns = db.raw.prepare('PRAGMA table_info(agent_round)').all() as Array<{ name: string }>;
    expect(columns.map((column) => column.name)).toContain('dry_run');
    const stored = db.raw.prepare('SELECT dry_run AS dry FROM agent_round WHERE id = 1').get() as { dry: number };
    expect(Number(stored.dry)).toBe(0);
    const names = db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>;
    const tableNames = names.map((row) => row.name);
    expect(tableNames).toContain('round_preview');
    expect(tableNames).toContain('material');
    expect(tableNames).toContain('archive_folder');
    db.close();
  });
});

describe('move gate', () => {
  it('moves into an existing folder, renames collisions, and leaves the source when mkdir fails', async () => {
    const root = await tempDir();
    const archive = path.join(root, 'archive');
    const db = new Database(path.join(root, 'filing.db'));
    const repo = new FilingRepository(db.raw);
    const folderDir = path.join(archive, '文档');
    const folder = repo.insertFolder('文档', 'builtin', folderDir, 1);
    const source = path.join(root, 'a.pdf');
    await writeFile(source, 'one');
    const material = repo.insertMaterial({
      fileName: 'a.pdf',
      originPath: source,
      pathKey: source.toLowerCase(),
      extension: 'pdf',
      sizeBytes: 3,
      now: 1
    });
    const gate = new MoveGate(repo, archive);
    const moved = await gate.commit(material.id, folder.id);
    expect(moved.actualPath.startsWith(folderDir)).toBe(true);
    await writeFile(source, 'two');
    repo.markStay(material.id, 'reset', 2);
    db.raw.prepare('UPDATE material SET current_path = ?, status = ? WHERE id = ?').run(source, 'pending', material.id);
    await writeFile(path.join(folderDir, 'a.pdf'), 'kept');
    const renamed = await gate.commit(material.id, folder.id);
    expect(path.basename(renamed.actualPath)).toBe('a_2.pdf');
    const blocked = path.join(archive, 'blocked');
    await writeFile(blocked, 'not-a-dir');
    const bad = repo.insertFolder('坏', 'builtin', blocked, 2);
    const other = path.join(root, 'b.pdf');
    await writeFile(other, 'stay');
    const second = repo.insertMaterial({
      fileName: 'b.pdf',
      originPath: other,
      pathKey: `${other.toLowerCase()}-b`,
      extension: 'pdf',
      sizeBytes: 4,
      now: 3
    });
    db.raw.prepare('UPDATE material SET current_path = ? WHERE id = ?').run(other, second.id);
    await expect(gate.commit(second.id, bad.id)).rejects.toThrow();
    expect((await stat(other)).isFile()).toBe(true);
    await expect(gate.commit(999, folder.id)).rejects.toThrow(/记录不存在/);
    const outside = path.join(root, 'outside');
    const stray = repo.insertFolder('外', 'builtin', outside, 3);
    await expect(gate.commit(material.id, stray.id)).rejects.toThrow(/归档根/);
    db.raw.prepare('UPDATE material SET file_name = ? WHERE id = ?').run(`..${path.sep}..${path.sep}leave.pdf`, material.id);
    await expect(gate.commit(material.id, folder.id)).rejects.toThrow(/文件夹内/);
    db.raw.prepare('UPDATE material SET file_name = ?, current_path = ? WHERE id = ?').run('a.pdf', path.join(root, 'missing.pdf'), material.id);
    await expect(gate.commit(material.id, folder.id)).rejects.toThrow();
    db.close();
  });
});

describe('repeated labels', () => {
  it('keeps the first two files in place when the third opens a specific folder', async () => {
    const root = await tempDir();
    const watch = path.join(root, 'watch');
    const archive = path.join(root, 'archive');
    const { mkdir } = await import('node:fs/promises');
    await mkdir(watch, { recursive: true });
    await mkdir(archive, { recursive: true });
    const db = new Database(':memory:');
    const service = new FilingService(db, localDecider());
    const repo = new FilingRepository(db.raw);
    const paths: string[] = [];
    const names = ['课件-1.pdf', '课件-2.pdf', '课件-3.pdf', '课件-4.pdf'];
    for (let index = 0; index < names.length; index += 1) {
      const name = names[index] ?? '';
      const full = path.join(watch, name);
      await writeFile(full, '%PDF');
      await service.runRound(watch, archive, 1000 + index);
      const row = repo.findMaterialByKey(pathKey(full));
      paths.push(row?.currentPath ?? '');
    }
    expect(paths[0]).toContain('文档');
    expect(paths[1]).toContain('文档');
    const firstAfter = await stat(paths[0] ?? '');
    const secondAfter = await stat(paths[1] ?? '');
    expect(firstAfter.isFile()).toBe(true);
    expect(secondAfter.isFile()).toBe(true);
    expect(paths[2]).toContain('课件');
    expect(paths[3]).toContain('课件');
    expect(repo.findMaterialByKey(pathKey(path.join(watch, '课件-1.pdf')))?.currentPath).toBe(paths[0]);
    expect(repo.findMaterialByKey(pathKey(path.join(watch, '课件-2.pdf')))?.currentPath).toBe(paths[1]);
    expect(paths[0]).not.toContain(`${path.sep}课件${path.sep}`);
    const moves = repo.listMoves();
    expect(moves.map((move) => move.outcome)).toEqual(['created', 'hit', 'created', 'hit']);
    const unknown = path.join(watch, 'mystery.xyz');
    await writeFile(unknown, '???');
    await service.runRound(watch, archive, 1005);
    const stayed = repo.findMaterialByKey(pathKey(unknown));
    expect(stayed?.status).toBe('pending');
    expect(stayed?.stayReason).toContain('不足以');
    expect(repo.listMoves().some((move) => move.fromPath === unknown)).toBe(false);
    const dashboard = buildDashboard(db.raw);
    expect(JSON.stringify(dashboard).includes('title:')).toBe(false);
    expect(repo.listTraces().length).toBeGreaterThan(0);
    expect(await readFile(paths[0] ?? '')).toBeTruthy();
    db.close();
  });

  it('moves into the folder the agent names and stays when the agent stays', async () => {
    const root = await tempDir();
    const watch = path.join(root, 'watch');
    const archive = path.join(root, 'archive');
    await mkdir(watch, { recursive: true });
    await mkdir(archive, { recursive: true });
    const db = new Database(':memory:');
    const repo = new FilingRepository(db.raw);
    const folder = repo.insertFolder('文档', 'builtin', path.join(archive, '文档'), 1);
    let calls = 0;
    const decider: FilingDecider = {
      decide(): Promise<FilingOutcome> {
        calls += 1;
        if (calls === 1) {
          return Promise.resolve({ action: 'hit', folderId: folder.id, label: folder.label, traces: ['submit_decision:hit'] });
        }
        return Promise.resolve({ action: 'stay', reason: '模型留下', traces: ['submit_decision:stay'] });
      }
    };
    const service = new FilingService(db, decider);
    const first = path.join(watch, 'a.pdf');
    await writeFile(first, 'FILE-BYTES-SENTINEL');
    await service.runRound(watch, archive, 1);
    const filed = repo.findMaterialByKey(pathKey(first));
    expect(filed?.currentPath.startsWith(path.join(archive, '文档'))).toBe(true);
    const second = path.join(watch, 'b.xyz');
    await writeFile(second, 'stay');
    await service.runRound(watch, archive, 2);
    const stayed = repo.findMaterialByKey(pathKey(second));
    expect(stayed?.status).toBe('pending');
    expect(stayed?.currentPath).toBe(second);
    expect(stayed?.stayReason).toBe('模型留下');
    expect(repo.listMoves().some((move) => move.fromPath === second)).toBe(false);
    expect(JSON.stringify(buildDashboard(db.raw)).includes('submit_decision')).toBe(false);
    expect(repo.listTraces().some((trace) => trace.detail === 'submit_decision:hit')).toBe(true);
    db.close();
  });
});
