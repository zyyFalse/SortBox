import { mkdir, mkdtemp, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FilingDecider, FilingOutcome } from '../../src/main/agent/filingAgent';
import { listMaterials, listMoves, listRoundMoves } from '../../src/main/app/readModel';
import { FilingApp } from '../../src/main/app/FilingApp';
import { FilingService } from '../../src/main/filing/FilingService';
import { Database } from '../../src/main/storage/sqlite/Database';
import { FilingRepository } from '../../src/main/storage/sqlite/FilingRepository';

async function tempDir(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'surface-'));
}

describe('record reads', () => {
  it('returns file size and the moves of one round, and omits stays', () => {
    const db = new Database(':memory:');
    const repo = new FilingRepository(db.raw);
    const source = path.join('watch', 'notes.pdf');
    const material = repo.insertMaterial({
      fileName: 'notes.pdf',
      originPath: source,
      pathKey: 'notes-pdf',
      extension: 'pdf',
      sizeBytes: 42,
      now: 1
    });
    repo.markStay(material.id, '留下', 2);
    const pending = listMaterials(db.raw, 'pending', '');
    expect(pending[0]?.sizeBytes).toBe(42);
    expect(listMoves(db.raw)).toEqual([]);
    const folder = repo.insertFolder('文档', 'builtin', path.join('archive', '文档'), 1);
    const destination = path.join('archive', '文档', 'notes.pdf');
    repo.insertMove({
      roundId: 9,
      materialId: material.id,
      folderId: folder.id,
      folderLabel: '文档',
      outcome: 'hit',
      fromPath: source,
      toPath: destination,
      createdAt: 3
    });
    const roundMoves = listRoundMoves(db.raw, 9);
    expect(roundMoves).toHaveLength(1);
    expect(roundMoves[0]).toMatchObject({ fileName: 'notes.pdf', outcome: 'hit', fromPath: source, toPath: destination });
    expect(typeof roundMoves[0]?.id).toBe('number');
    db.close();
  });
});

describe('dry run', () => {
  it('records the intended folder and leaves the file in place', async () => {
    const root = await tempDir();
    const watch = path.join(root, 'watch');
    const archive = path.join(root, 'archive');
    await mkdir(watch, { recursive: true });
    await mkdir(archive, { recursive: true });
    const db = new Database(':memory:');
    const repo = new FilingRepository(db.raw);
    repo.setPreference('dry_run', '1');
    const decider: FilingDecider = {
      decide(): Promise<FilingOutcome> {
        return Promise.resolve({ action: 'create', label: '图片', kind: 'builtin', traces: [] });
      }
    };
    const service = new FilingService(db, decider);
    const source = path.join(watch, 'shot.png');
    await writeFile(source, 'png');
    const round = await service.runRound(watch, archive, 7);
    expect((await stat(source)).isFile()).toBe(true);
    expect(repo.listMoves()).toEqual([]);
    expect(repo.listFolders()).toEqual([]);
    const preview = db.raw.prepare('SELECT action, folder_label FROM round_preview WHERE round_id = ?').get(round.id) as {
      action: string;
      folder_label: string;
    };
    expect(preview).toEqual({ action: 'create', folder_label: '图片' });
    const stored = db.raw.prepare('SELECT dry_run AS dry, filed FROM agent_round WHERE id = ?').get(round.id) as { dry: number; filed: number };
    expect(Number(stored.dry)).toBe(1);
    expect(Number(stored.filed)).toBe(0);
    db.close();
  });

  it('keeps the switch, refuses a run without both directories, and leaves a real round unmarked', async () => {
    const root = await tempDir();
    const watch = path.join(root, 'watch');
    const archive = path.join(root, 'archive');
    await mkdir(watch, { recursive: true });
    await mkdir(archive, { recursive: true });
    const db = new Database(':memory:');
    const app = new FilingApp(db);
    const empty = await app.dashboard();
    expect(empty.dryRun).toBe(false);
    expect(empty.watchDir).toBe('');
    await expect(app.runNow()).rejects.toThrow(/还缺目录/);
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM agent_round').get()).toEqual({ n: 0 });
    await app.setDryRun(true);
    await app.completeSetup(watch, '');
    await expect(app.runNow()).rejects.toThrow(/还缺目录/);
    await app.completeSetup(watch, archive);
    const repo = new FilingRepository(db.raw);
    const folder = repo.insertFolder('文档', 'builtin', path.join(archive, '文档'), 1);
    await mkdir(path.join(archive, '文档'), { recursive: true });
    const source = path.join(watch, 'a.pdf');
    await writeFile(source, 'pdf');
    await app.setDryRun(false);
    const service = new FilingService(db, {
      decide(): Promise<FilingOutcome> {
        return Promise.resolve({ action: 'hit', folderId: folder.id, label: '文档', traces: [] });
      }
    });
    await service.runRound(watch, archive, 11);
    const real = await app.dashboard();
    expect(real.dryRun).toBe(false);
    expect(real.watchDir).toBe(watch);
    expect(real.archiveRoot).toBe(archive);
    expect(real.rounds[0]?.dryRun).toBe(false);
    await app.setDryRun(true);
    await service.runRound(watch, archive, 12);
    const still = await app.dashboard();
    expect(still.dryRun).toBe(true);
    expect(still.rounds[0]?.dryRun).toBe(true);
    db.close();
  });

  it('passes a saved hint into the filing decision', async () => {
    const root = await tempDir();
    const watch = path.join(root, 'in');
    const archive = path.join(root, 'out');
    await mkdir(watch, { recursive: true });
    await mkdir(archive, { recursive: true });
    await writeFile(path.join(watch, 'a.pdf'), 'pdf');
    const db = new Database(':memory:');
    new FilingRepository(db.raw).setPreference('filing_hint', '发票放进财务');
    let hint = '';
    const service = new FilingService(db, {
      decide(input): Promise<FilingOutcome> {
        hint = input.userHint ?? '';
        return Promise.resolve({ action: 'stay', reason: '停', traces: [] });
      }
    });
    await service.runRound(watch, archive, 3);
    expect(hint).toBe('发票放进财务');
    db.close();
  });
});
