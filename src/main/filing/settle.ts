/**
 * 目录顶层是否还在写入。未完成的下载，或两次查看之间大小有变化，都算正在写入。
 */
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

export const BUSY_MESSAGE = '目录里还有文件正在写入';

const PARTIAL = ['.crdownload', '.part', '.tmp', '.download', '.partial'];

interface Snap {
  name: string;
  size: number;
  mtimeMs: number;
}

async function snapshot(dir: string): Promise<Snap[]> {
  const names = await readdir(dir);
  const rows: Snap[] = [];
  for (const name of names) {
    const info = await stat(path.join(dir, name)).catch(() => null);
    if (!info?.isFile()) {
      continue;
    }
    rows.push({ name, size: info.size, mtimeMs: info.mtimeMs });
  }
  rows.sort((left, right) => left.name.localeCompare(right.name));
  return rows;
}

function partial(name: string): boolean {
  const lower = name.toLowerCase();
  return PARTIAL.some((suffix) => lower.endsWith(suffix));
}

export async function directoryBusy(dir: string, waitMs: number): Promise<boolean> {
  const first = await snapshot(dir);
  if (first.some((row) => partial(row.name))) {
    return true;
  }
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  const second = await snapshot(dir);
  if (second.some((row) => partial(row.name))) {
    return true;
  }
  return JSON.stringify(first) !== JSON.stringify(second);
}
