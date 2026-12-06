import { createRequire } from 'node:module';
import type { SqlDatabase, SqlStatement } from './sql';

interface SyncStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { lastInsertRowid: number | bigint; changes: number };
}

interface SyncDatabase {
  exec(sql: string): void;
  prepare(sql: string): SyncStatement;
  close(): void;
}

const nodeRequire = createRequire(import.meta.url);

/** Node 自带 SQLite。单测和没有原生模块时使用。 */
export function openNodeSqlite(filePath: string): SqlDatabase {
  const sqlite = nodeRequire('node:sqlite') as {
    DatabaseSync: new (location: string) => SyncDatabase;
  };
  const db = new sqlite.DatabaseSync(filePath);
  let depth = 0;
  return {
    pragma(source: string): unknown {
      try {
        db.exec(`PRAGMA ${source}`);
      } catch {
        // 内存库不一定接受 WAL。
      }
      return null;
    },
    exec(sql: string): void {
      db.exec(sql);
    },
    prepare(sql: string): SqlStatement {
      const statement = db.prepare(sql);
      return {
        get: (...params: unknown[]) => statement.get(...params),
        all: (...params: unknown[]) => statement.all(...params),
        run: (...params: unknown[]) => statement.run(...params)
      };
    },
    transaction<T>(work: () => T): () => T {
      return () => {
        const point = depth;
        if (point === 0) {
          db.exec('BEGIN');
        } else {
          db.exec(`SAVEPOINT nest${point}`);
        }
        depth += 1;
        try {
          const result = work();
          if (point === 0) {
            db.exec('COMMIT');
          } else {
            db.exec(`RELEASE nest${point}`);
          }
          depth -= 1;
          return result;
        } catch (error) {
          if (point === 0) {
            db.exec('ROLLBACK');
          } else {
            db.exec(`ROLLBACK TO nest${point}`);
            db.exec(`RELEASE nest${point}`);
          }
          depth -= 1;
          throw error;
        }
      };
    },
    close(): void {
      db.close();
    }
  };
}
