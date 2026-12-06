/**
 * 唯一允许改动用户文件位置的函数。
 * 同名不覆盖。跨盘复制失败时留下源文件。
 */
import { copyFile, mkdir, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pathKey } from '../core/paths';
import { withSuffix } from '../model/naming';

export class FileActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FileActionError';
  }
}

async function unusedTarget(desiredTargetAbs: string): Promise<string> {
  const directory = path.dirname(desiredTargetAbs);
  const fileName = path.basename(desiredTargetAbs);
  for (let index = 1; index <= 999; index += 1) {
    const candidate = path.join(directory, withSuffix(fileName, index));
    try {
      await stat(candidate);
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? String(error.code) : '';
      if (code === 'ENOENT') {
        return candidate;
      }
      throw error;
    }
  }
  throw new FileActionError('无法生成不冲突的文件名');
}

export async function moveFile(
  sourceAbs: string,
  desiredTargetAbs: string
): Promise<{ actualPath: string; renamed: boolean }> {
  await mkdir(path.dirname(desiredTargetAbs), { recursive: true });
  if (pathKey(sourceAbs) === pathKey(desiredTargetAbs)) {
    throw new FileActionError('目标与源相同');
  }
  const actualPath = await unusedTarget(desiredTargetAbs);
  const renamed = pathKey(actualPath) !== pathKey(desiredTargetAbs);
  try {
    await rename(sourceAbs, actualPath);
    return { actualPath, renamed };
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? String(error.code) : '';
    if (code !== 'EXDEV') {
      throw new FileActionError(error instanceof Error ? error.message : '移动失败');
    }
  }
  try {
    await copyFile(sourceAbs, actualPath);
    const sourceStat = await stat(sourceAbs);
    const targetStat = await stat(actualPath);
    if (sourceStat.size !== targetStat.size) {
      throw new Error('大小不一致');
    }
    await unlink(sourceAbs);
    return { actualPath, renamed };
  } catch (error) {
    try {
      await unlink(actualPath);
    } catch {
      // 半截目标可能还没出现。源文件仍然留在原地。
    }
    const reason = error instanceof Error ? error.message : '未知原因';
    throw new FileActionError(`跨盘移动失败：${reason}`);
  }
}
