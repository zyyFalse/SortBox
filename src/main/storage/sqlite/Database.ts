import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { logger } from '../../core/logger';
import { applyMigrations, assertSchema } from './migrations';
import { openNodeSqlite } from './nodeFallback';
import type { SqlDatabase } from './sql';

const nodeRequire = createRequire(import.meta.url);

function openConnection(filePath: string): SqlDatabase {
  try {
    const BetterSqlite = nodeRequire('better-sqlite3') as new (location: string) => SqlDatabase;
    return new BetterSqlite(filePath);
  } catch {
    logger.warn('原生模块不可用，改用 Node 自带的 SQLite');
    return openNodeSqlite(filePath);
  }
}

export class Database {
  readonly raw: SqlDatabase;

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      mkdirSync(path.dirname(filePath), { recursive: true });
    }
    this.raw = openConnection(filePath);
    this.raw.pragma('journal_mode = WAL');
    this.raw.pragma('foreign_keys = ON');
    applyMigrations(this.raw);
    assertSchema(this.raw);
  }

  transaction<T>(work: () => T): T {
    return this.raw.transaction(work)();
  }

  close(): void {
    this.raw.close();
  }
}
