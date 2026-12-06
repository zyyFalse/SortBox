import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FilingOutcome } from '../../src/main/agent/filingAgent';
import { FilingApp } from '../../src/main/app/FilingApp';
import { FilingService } from '../../src/main/filing/FilingService';
import { Database } from '../../src/main/storage/sqlite/Database';

const stay: FilingOutcome = { action: 'stay', reason: '停', traces: [] };

async function dirs(): Promise<{ watch: string; archive: string }> {
  const root = await mkdtemp(path.join(tmpdir(), 'quiet-'));
  const watch = path.join(root, 'in');
  const archive = path.join(root, 'out');
  await mkdir(watch);
  await mkdir(archive);
  return { watch, archive };
}

describe('quiet start', () => {
  it('stays idle until the user starts watching', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const app = new FilingApp(db, { decide: (): Promise<FilingOutcome> => Promise.resolve(stay) }, 0);
    expect((await app.dashboard()).watching).toBe(false);
    await expect(app.setWatch(true)).rejects.toThrow(/还缺目录/);
    await app.completeSetup(watch, archive);
    await app.setWatch(true);
    expect((await app.dashboard()).watching).toBe(true);
    app.stopWatch();
    expect((await app.dashboard()).watching).toBe(false);
    db.close();
  });

  it('refuses a second round and a file that is still downloading', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    let release = (): void => undefined;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started = false;
    const app = new FilingApp(db, {
      decide: async (): Promise<FilingOutcome> => {
        started = true;
        await hold;
        return stay;
      }
    }, 0);
    await app.completeSetup(watch, archive);
    await writeFile(path.join(watch, 'a.txt'), 'a');
    const first = app.runNow();
    for (let i = 0; i < 50 && !started; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await expect(app.runNow()).rejects.toThrow('正在整理');
    release();
    await first;
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM agent_round').get()).toEqual({ n: 1 });
    await writeFile(path.join(watch, 'b.pdf.crdownload'), 'part');
    await expect(app.runNow()).rejects.toThrow('目录里还有文件正在写入');
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM agent_round').get()).toEqual({ n: 1 });
    db.close();
  });

  it('gives overlapping rounds different ids', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const service = new FilingService(db, { decide: (): Promise<FilingOutcome> => Promise.resolve(stay) });
    const rounds = await Promise.all([
      service.runRound(watch, archive, 5),
      service.runRound(watch, archive, 5)
    ]);
    expect(rounds[0]?.id).not.toBe(rounds[1]?.id);
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM agent_round').get()).toEqual({ n: 2 });
    db.close();
  });

  it('stops after the current file and leaves a partial round', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const app = new FilingApp(db, {
      decide: async (): Promise<FilingOutcome> => {
        await app.stopRun();
        return stay;
      }
    }, 0);
    await app.completeSetup(watch, archive);
    await writeFile(path.join(watch, 'a.txt'), 'a');
    await writeFile(path.join(watch, 'b.txt'), 'b');
    await writeFile(path.join(watch, 'c.txt'), 'c');
    await app.runNow();
    expect(db.raw.prepare('SELECT scanned FROM agent_round').get()).toEqual({ scanned: 1 });
    expect((await app.dashboard()).notice).toContain('已停止');
    expect((await app.dashboard()).progress.running).toBe(false);
    db.close();
  });

  it('waits out a quiet period and then runs another round', async () => {
    const { watch, archive } = await dirs();
    const db = new Database(':memory:');
    const app = new FilingApp(db, { decide: (): Promise<FilingOutcome> => Promise.resolve(stay) }, 0, 60);
    await app.completeSetup(watch, archive);
    await app.setWatch(true);
    await delay(20);
    expect(roundCount(db)).toBe(0);
    await delay(400);
    expect(roundCount(db)).toBeGreaterThanOrEqual(2);
    app.stopWatch();
    db.close();
  });
});

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function roundCount(db: Database): number {
  const row = db.raw.prepare('SELECT COUNT(*) AS n FROM agent_round').get() as { n: number };
  return Number(row.n);
}
