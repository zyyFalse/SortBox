/** 主进程交给界面的数据。这里没有工具读取记录。 */

import type { ModelSettings } from '@shared/filing/models';

export interface FilingProgress {
  running: boolean;
  done: number;
  total: number;
  fileName: string;
}

export const IDLE_PROGRESS: FilingProgress = { running: false, done: 0, total: 0, fileName: '' };

export interface DashboardState {
  ready: boolean;
  notice: string;
  pendingCount: number;
  folderCount: number;
  watchDir: string;
  archiveRoot: string;
  dryRun: boolean;
  watching: boolean;
  progress: FilingProgress;
  rounds: RoundRow[];
}

export interface RoundRow {
  id: number;
  scanned: number;
  filed: number;
  stayed: number;
  failed: number;
  startedAt: number;
  dryRun: boolean;
}

export interface FolderRow {
  id: number;
  label: string;
  kind: 'builtin' | 'specific';
  directory: string;
  createdAt: number;
  fileCount: number;
}

/** 直接从目录读到的文件，不包含正文。 */
export interface DiskFile {
  fileName: string;
  extension: string;
  sizeBytes: number;
  modifiedAt: number;
  path: string;
  originPath: string | null;
  folderLabel: string | null;
  stayReason: string | null;
}

export interface MaterialRow {
  id: number;
  fileName: string;
  currentPath: string;
  status: 'pending' | 'filed';
  stayReason: string | null;
  folderLabel: string | null;
  sizeBytes: number;
}

export interface RoundMoveRow {
  id: number;
  fileName: string;
  outcome: 'hit' | 'created';
  fromPath: string;
  toPath: string;
}

export interface RoundPreviewRow {
  id: number;
  fileName: string;
  action: string;
  folderLabel: string;
  reason: string;
}

export interface MoveRow {
  id: number;
  folderLabel: string;
  outcome: 'hit' | 'created';
  fromPath: string;
  toPath: string;
  createdAt: number;
}

export interface MaterialDetail extends MaterialRow {
  originPath: string;
}

export interface SetupState {
  watchDir: string;
  archiveRoot: string;
}

export interface FilingApi {
  getSetup(): Promise<SetupState | null>;
  completeSetup(watchDir: string, archiveRoot: string): Promise<void>;
  pickDirectory(title: string): Promise<string | null>;
  dashboard(): Promise<DashboardState>;
  runNow(): Promise<RoundRow>;
  stopRun(): Promise<void>;
  setWatch(on: boolean): Promise<void>;
  setDryRun(on: boolean): Promise<void>;
  listFolders(): Promise<FolderRow[]>;
  listFolderFiles(directory: string): Promise<DiskFile[]>;
  listWatchFiles(): Promise<DiskFile[]>;
  listRounds(): Promise<RoundRow[]>;
  listPending(): Promise<MaterialRow[]>;
  listMoves(): Promise<MoveRow[]>;
  listMaterials(keyword: string): Promise<MaterialRow[]>;
  getMaterial(id: number): Promise<MaterialDetail | null>;
  getFolder(id: number): Promise<FolderRow | null>;
  getRound(id: number): Promise<RoundRow | null>;
  listRoundMoves(roundId: number): Promise<RoundMoveRow[]>;
  listRoundPreview(roundId: number): Promise<RoundPreviewRow[]>;
  getModelSettings(): Promise<ModelSettings>;
  saveModelSettings(provider: string, modelId: string, secret: string, hint?: string): Promise<void>;
}
