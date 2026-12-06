import { mkdtemp, mkdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FilingOutcome } from '../../src/main/agent/filingAgent';
import { FilingApp } from '../../src/main/app/FilingApp';
import { FilingService } from '../../src/main/filing/FilingService';
import { Database } from '../../src/main/storage/sqlite/Database';
import { pathKey } from '../../src/main/core/paths';
import { FilingRepository } from '../../src/main/storage/sqlite/FilingRepository';

async function dirs(): Promise<{ watch: string; archive: string }> {
  const root = await mkdtemp(path.join(tmpdir(), 'archive-view-'));
  const watch = path.join(root, 'in');
  const archive = path.join(root, 'out');
  await mkdir(watch);
  await mkdir(archive);
  return { watch, archive };
}

describe('archive directory', () => {
  it('lists folders that exist after filing and ignores names that are only in the database', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const app = new FilingApp(db, { decide: (): Promise<FilingOutcome> => Promise.resolve({ action: 'stay', reason: '停', traces: [] }) }, 0);
    await app.completeSetup(watch, archive);
    await mkdir(path.join(archive, '压缩包'));
    await writeFile(path.join(archive, '压缩包', 'a.zip'), 'zip');
    await writeFile(path.join(watch, 'b.txt'), 'hello');
    new FilingRepository(db.raw).insertFolder('幽灵', 'specific', path.join(archive, '幽灵不见了'), 1);

    const folders = await app.listFolders();
    expect(folders.map((folder) => folder.label)).toEqual(['压缩包']);
    expect(folders[0]?.fileCount).toBe(1);
    const inside = await app.listFolderFiles(folders[0]?.directory ?? '');
    expect(inside[0]).toMatchObject({ fileName: 'a.zip', extension: 'zip', sizeBytes: 3, folderLabel: '压缩包' });
    const watching = await app.listWatchFiles();
    expect(watching.map((file) => file.fileName)).toEqual(['b.txt']);
    expect(watching[0]?.sizeBytes).toBe(5);
    expect(await app.listFolderFiles(watch)).toEqual([]);
    db.close();
  });

  it('keeps a round when the decision throws', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const service = new FilingService(db, {
      decide(): Promise<FilingOutcome> {
        return Promise.reject(new Error('模型失败'));
      }
    });
    await writeFile(path.join(watch, 'c.txt'), 'c');
    const round = await service.runRound(watch, archive, 9);
    expect(round.scanned).toBe(1);
    expect(round.failed).toBe(1);
    expect(db.raw.prepare('SELECT failed FROM agent_round').get()).toEqual({ failed: 1 });
    expect(db.raw.prepare('SELECT action, reason FROM round_preview').get()).toEqual({ action: 'failed', reason: '模型失败' });
    db.close();
  });

  it('moves the watch file when the saved location no longer exists', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const repo = new FilingRepository(db.raw);
    const source = path.join(watch, 'notes.txt');
    await writeFile(source, 'abc');
    const material = repo.insertMaterial({
      fileName: 'notes.txt',
      originPath: source,
      pathKey: pathKey(source),
      extension: 'txt',
      sizeBytes: 3,
      now: 1
    });
    const staleFolder = repo.insertFolder('文档', 'builtin', path.join(archive, '文档'), 1);
    repo.markFiled(material.id, staleFolder.id, path.join(archive, '文档', 'notes.txt'), 2);
    repo.markStay(material.id, '上次失败', 3);
    const service = new FilingService(db, {
      decide(): Promise<FilingOutcome> {
        return Promise.resolve({ action: 'create', label: '数据挖掘', kind: 'builtin', reason: '归入数据挖掘', traces: [] });
      }
    });
    const round = await service.runRound(watch, archive, 4);
    expect(round.filed).toBe(1);
    expect(round.failed).toBe(0);
    expect((await stat(path.join(archive, '数据挖掘', 'notes.txt'))).isFile()).toBe(true);
    await expect(stat(source)).rejects.toThrow();
    db.close();
  });
});
