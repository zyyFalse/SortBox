export interface SqlStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { lastInsertRowid: number | bigint; changes: number };
}

export interface SqlDatabase {
  pragma(source: string): unknown;
  exec(sql: string): void;
  prepare(sql: string): SqlStatement;
  transaction<T>(work: () => T): () => T;
  close(): void;
}
