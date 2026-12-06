/**
 * 移动闸门只接受资料编号和文件夹编号。
 * 目标路径由文件夹记录自己算出，调用方不能传入自由路径。
 */
import path from 'node:path';
import { isPathInside } from '../core/paths';
import { FileActionError, moveFile } from './move';
import type { FilingRepository } from '../storage/sqlite/FilingRepository';

export class MoveGate {
  constructor(
    private readonly repo: FilingRepository,
    private readonly archiveRoot: string
  ) {}

  async commit(materialId: number, folderId: number): Promise<{ actualPath: string; renamed: boolean }> {
    const material = this.repo.getMaterial(materialId);
    const folder = this.repo.getFolder(folderId);
    if (!material || !folder) {
      throw new FileActionError('记录不存在');
    }
    if (!isPathInside(folder.directory, this.archiveRoot)) {
      throw new FileActionError('文件夹不在归档根内');
    }
    const desired = path.join(folder.directory, material.fileName);
    if (!isPathInside(desired, folder.directory)) {
      throw new FileActionError('目标不在文件夹内');
    }
    try {
      return await moveFile(material.currentPath, desired);
    } catch (error) {
      if (error instanceof FileActionError) {
        throw error;
      }
      throw new FileActionError(error instanceof Error ? error.message : '移动失败');
    }
  }
}
