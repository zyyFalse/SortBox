import path from 'node:path';

/** Windows 上比较路径时忽略大小写。 */
export function pathKey(value: string): string {
  const resolved = path.resolve(value);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/** 文件是否位于目录里面（含目录自己）。 */
export function isPathInside(filePath: string, directory: string): boolean {
  const file = pathKey(filePath);
  const dir = pathKey(directory);
  if (file === dir) {
    return true;
  }
  const prefix = dir.endsWith(path.sep) ? dir : `${dir}${path.sep}`;
  return file.startsWith(prefix);
}

/**
 * 参考实现的数据在 %APPDATA%\Sortbox\sortbox。
 * 本目录固定用调用方传入的 userData 下的 filing，并拒绝那条旧路径。
 */
export function dataDirFromUserData(userData: string): string {
  const dir = path.resolve(userData, 'filing');
  const forbidden = path.resolve(userData, '..', 'Sortbox', 'sortbox');
  if (pathKey(dir) === pathKey(forbidden) || pathKey(dir).includes(`${path.sep}sortbox${path.sep}sortbox`)) {
    throw new Error('拒绝使用参考实现的数据目录');
  }
  return dir;
}

export function dbFileIn(dataDir: string): string {
  return path.join(dataDir, 'filing.db');
}
