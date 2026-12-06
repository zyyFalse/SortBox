import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { DiskFile, FolderRow } from '@shared/types/api';
import { isPathInside, pathKey } from '../core/paths';
import { fileExtension } from '../model/naming';

/** 整理后的目录里实际存在的子文件夹。不读取数据库里残留的名称。 */
export async function readArchiveFolders(archiveRoot: string): Promise<FolderRow[]> {
  if (!archiveRoot) {
    return [];
  }
  const rootInfo = await stat(archiveRoot).catch(() => null);
  if (!rootInfo?.isDirectory()) {
    return [];
  }
  const entries = await readdir(archiveRoot, { withFileTypes: true });
  const used = new Set<number>();
  const folders: FolderRow[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const directory = path.join(archiveRoot, entry.name);
    const info = await stat(directory).catch(() => null);
    if (!info?.isDirectory()) {
      continue;
    }
    const nested = await readdir(directory, { withFileTypes: true }).catch(() => []);
    folders.push({
      id: uniqueId(directory, used),
      label: entry.name,
      kind: 'builtin',
      directory,
      createdAt: Math.round(info.mtimeMs),
      fileCount: nested.filter((item) => item.isFile()).length
    });
  }
  folders.sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'));
  return folders;
}

/** 只列出目录自己这一层的文件。目录必须位于给定根里面。 */
export async function describeDirectory(
  root: string,
  directory: string,
  lookup: (filePath: string) => { originPath: string | null; stayReason: string | null } | null
): Promise<DiskFile[]> {
  if (!root || !directory || !isPathInside(directory, root)) {
    return [];
  }
  const info = await stat(directory).catch(() => null);
  if (!info?.isDirectory()) {
    return [];
  }
  const label = pathKey(directory) === pathKey(root) ? null : path.basename(directory);
  const entries = await readdir(directory, { withFileTypes: true });
  const files: DiskFile[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const full = path.join(directory, entry.name);
    const fileInfo = await stat(full).catch(() => null);
    if (!fileInfo?.isFile()) {
      continue;
    }
    const known = lookup(full);
    files.push({
      fileName: entry.name,
      extension: fileExtension(entry.name),
      sizeBytes: fileInfo.size,
      modifiedAt: Math.round(fileInfo.mtimeMs),
      path: full,
      originPath: known?.originPath ?? null,
      folderLabel: label,
      stayReason: known?.stayReason ?? null
    });
  }
  files.sort((left, right) => left.fileName.localeCompare(right.fileName, 'zh-CN'));
  return files;
}

function uniqueId(directory: string, used: Set<number>): number {
  let hash = 7;
  const key = pathKey(directory);
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash, 33) + key.charCodeAt(index);
  }
  let id = hash === 0 ? 1 : Math.abs(hash);
  while (used.has(id)) {
    id += 1;
  }
  used.add(id);
  return id;
}
