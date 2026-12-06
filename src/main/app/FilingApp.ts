import type { DashboardState, DiskFile, FilingApi, FilingProgress, FolderRow, MaterialDetail, RoundMoveRow, RoundPreviewRow, RoundRow } from '@shared/types/api';
import { IDLE_PROGRESS } from '@shared/types/api';
import { modelChoices, resolveModel, type ModelProvider, type ModelSettings } from '@shared/filing/models';
import { buildDashboard, getRound, listMaterials, listMoves, listRoundMoves, listRoundPreview, listRounds } from './readModel';
import { createOpenAIFilingDecider, type FilingDecider } from '../agent/filingAgent';
import { DirectoryWatch } from '../agent/watcher';
import { QUIET_WAIT_MS, WatchSession } from '../agent/watchSession';
import { describeDirectory, readArchiveFolders } from '../filing/directoryListing';
import { FilingService } from '../filing/FilingService';
import { BUSY_MESSAGE, directoryBusy } from '../filing/settle';
import type { Database } from '../storage/sqlite/Database';
import { FilingRepository } from '../storage/sqlite/FilingRepository';

export class FilingApp implements FilingApi {
  private readonly filing: FilingService;
  private readonly repo: FilingRepository;
  private readonly session: WatchSession;
  private watching = false;
  private running = false;
  private stopRequested = false;
  private notice = '';
  private progress: FilingProgress = { ...IDLE_PROGRESS };
  private notify: (notice: string) => void = () => undefined;
  private progressNotify: (progress: FilingProgress) => void = () => undefined;

  constructor(
    private readonly db: Database,
    decider?: FilingDecider,
    private readonly settleMs = 400,
    quietMs = QUIET_WAIT_MS
  ) {
    this.filing = new FilingService(db, decider ?? createOpenAIFilingDecider(undefined, () => this.readModelConfig()));
    this.repo = new FilingRepository(db.raw);
    this.session = new WatchSession(new DirectoryWatch(), () => this.runNow(), quietMs);
  }

  setNotifier(notify: (notice: string) => void): void {
    this.notify = notify;
  }

  setProgressNotifier(notify: (progress: FilingProgress) => void): void {
    this.progressNotify = notify;
  }

  stopWatch(): void {
    const wasWatching = this.watching;
    this.watching = false;
    this.session.stop();
    if (wasWatching) {
      this.publish('已停止监视');
    }
  }

  getSetup(): Promise<{ watchDir: string; archiveRoot: string } | null> {
    return Promise.resolve(this.readSetup());
  }

  private readSetup(): { watchDir: string; archiveRoot: string } | null {
    const watchDir = this.repo.getPreference('watch_dir');
    const archiveRoot = this.repo.getPreference('archive_root');
    if (!watchDir || !archiveRoot) {
      return null;
    }
    return { watchDir, archiveRoot };
  }

  completeSetup(watchDir: string, archiveRoot: string): Promise<void> {
    this.repo.setPreference('watch_dir', watchDir);
    this.repo.setPreference('archive_root', archiveRoot);
    if (this.watching && watchDir && archiveRoot) {
      this.session.start(watchDir);
    }
    return Promise.resolve();
  }

  pickDirectory(title: string): Promise<string | null> {
    return import('../system/pickDirectory').then((mod) => mod.pickDirectory(title));
  }

  async dashboard(): Promise<DashboardState> {
    const base = buildDashboard(this.db.raw, this.notice);
    const folders = await readArchiveFolders(base.archiveRoot);
    return { ...base, watching: this.watching, progress: this.progress, folderCount: folders.length };
  }

  async runNow(): Promise<ReturnType<typeof getRound> & object> {
    if (this.running) {
      this.publish('正在整理');
      throw new Error('正在整理');
    }
    this.running = true;
    this.stopRequested = false;
    this.publishProgress(0, 0, '', true);
    try {
      const setup = this.readSetup();
      if (!setup) {
        this.publish('还缺目录');
        throw new Error('还缺目录');
      }
      if (await directoryBusy(setup.watchDir, this.settleMs)) {
        this.publish(BUSY_MESSAGE);
        throw new Error(BUSY_MESSAGE);
      }
      if (this.stopRequested) {
        this.publish('已停止');
        return this.idleRound();
      }
      const round = await this.filing.runRound(setup.watchDir, setup.archiveRoot, Date.now(), {
        stopped: () => this.stopRequested,
        onProgress: (done, total, fileName) => this.publishProgress(done, total, fileName, true)
      });
      this.publish(this.stopRequested ? `已停止，已处理 ${round.scanned} 个` : `归档 ${round.filed}，留下 ${round.stayed}`);
      return {
        id: round.id,
        startedAt: round.startedAt,
        scanned: round.scanned,
        filed: round.filed,
        stayed: round.stayed,
        failed: round.failed,
        dryRun: this.repo.getPreference('dry_run') === '1'
      };
    } finally {
      this.running = false;
      this.stopRequested = false;
      this.publishProgress(this.progress.done, this.progress.total, '', false);
      this.session.noteFinished();
    }
  }

  stopRun(): Promise<void> {
    if (!this.running) {
      this.publish('现在没有在整理');
      return Promise.resolve();
    }
    this.stopRequested = true;
    this.publish('正在停止');
    return Promise.resolve();
  }

  setWatch(on: boolean): Promise<void> {
    if (!on) {
      this.stopWatch();
      return Promise.resolve();
    }
    const setup = this.readSetup();
    if (!setup) {
      return Promise.reject(new Error('还缺目录'));
    }
    this.watching = true;
    this.session.start(setup.watchDir);
    this.publish('已开始监视，目录五分钟没有变化后整理');
    return Promise.resolve();
  }

  setDryRun(on: boolean): Promise<void> {
    this.repo.setPreference('dry_run', on ? '1' : '0');
    return Promise.resolve();
  }

  listFolders(): Promise<FolderRow[]> {
    return readArchiveFolders(this.repo.getPreference('archive_root') ?? '');
  }

  listFolderFiles(directory: string): Promise<DiskFile[]> {
    return this.filesOf(this.repo.getPreference('archive_root') ?? '', directory);
  }

  listWatchFiles(): Promise<DiskFile[]> {
    const dir = this.repo.getPreference('watch_dir') ?? '';
    return this.filesOf(dir, dir);
  }

  listRounds(): Promise<RoundRow[]> {
    return Promise.resolve(listRounds(this.db.raw));
  }

  private filesOf(root: string, directory: string): Promise<DiskFile[]> {
    return describeDirectory(root, directory, (filePath) => this.repo.findMaterialAt(filePath));
  }

  listPending(): Promise<ReturnType<typeof listMaterials>> {
    return Promise.resolve(listMaterials(this.db.raw, 'pending', ''));
  }

  listMoves(): Promise<ReturnType<typeof listMoves>> {
    return Promise.resolve(listMoves(this.db.raw));
  }

  listMaterials(keyword: string): Promise<ReturnType<typeof listMaterials>> {
    return Promise.resolve(listMaterials(this.db.raw, 'all', keyword));
  }

  getMaterial(id: number): Promise<MaterialDetail | null> {
    const row = this.repo.getMaterial(id);
    if (!row) {
      return Promise.resolve(null);
    }
    const folder = row.folderId === null ? null : this.repo.getFolder(row.folderId);
    return Promise.resolve({
      id: row.id,
      fileName: row.fileName,
      currentPath: row.currentPath,
      originPath: row.originPath,
      status: row.status,
      stayReason: row.stayReason,
      folderLabel: folder?.label ?? null,
      sizeBytes: row.sizeBytes
    });
  }

  async getFolder(id: number): Promise<FolderRow | null> {
    const folders = await readArchiveFolders(this.repo.getPreference('archive_root') ?? '');
    return folders.find((folder) => folder.id === id) ?? null;
  }

  getRound(id: number): Promise<RoundRow | null> {
    return Promise.resolve(getRound(this.db.raw, id));
  }

  listRoundMoves(roundId: number): Promise<RoundMoveRow[]> {
    return Promise.resolve(listRoundMoves(this.db.raw, roundId));
  }

  listRoundPreview(roundId: number): Promise<RoundPreviewRow[]> {
    return Promise.resolve(listRoundPreview(this.db.raw, roundId));
  }

  getModelSettings(): Promise<ModelSettings> {
    const provider = this.provider();
    const storedModel = this.repo.getPreference(provider === 'deepseek' ? 'deepseek_model' : 'openai_model');
    const modelId = resolveModel(provider, storedModel) ?? (provider === 'deepseek' ? 'deepseek-chat' : 'gpt-5.4-mini');
    return Promise.resolve({
      provider,
      modelId,
      secret: this.providerSecret(provider),
      hint: this.repo.getPreference('filing_hint') ?? '',
      choices: modelChoices(provider)
    });
  }

  saveModelSettings(providerArg: string, modelId: string, secret: string, hint?: string): Promise<void> {
    const provider = providerArg === 'deepseek' ? 'deepseek' : providerArg === 'openai' ? 'openai' : null;
    const chosen = provider ? resolveModel(provider, modelId) : null;
    if (!provider || chosen !== modelId.trim()) {
      return Promise.reject(new Error('不支持的模型'));
    }
    this.repo.setPreference('model_provider', provider);
    this.repo.setPreference(provider === 'deepseek' ? 'deepseek_model' : 'openai_model', chosen);
    const trimmed = secret.trim();
    if (trimmed) {
      this.repo.setPreference(provider === 'deepseek' ? 'deepseek_secret' : 'openai_secret', trimmed);
    }
    if (typeof hint === 'string') {
      this.repo.setPreference('filing_hint', hint.trim());
    }
    return Promise.resolve();
  }

  private provider(): ModelProvider {
    return this.repo.getPreference('model_provider') === 'deepseek' ? 'deepseek' : 'openai';
  }

  private providerSecret(provider: ModelProvider): string {
    if (provider === 'deepseek') {
      return this.repo.getPreference('deepseek_secret')?.trim() || process.env.DEEPSEEK_API_KEY?.trim() || '';
    }
    return this.repo.getPreference('openai_secret')?.trim() || process.env.OPENAI_API_KEY?.trim() || '';
  }

  private readModelConfig(): { provider: ModelProvider; secret: string; modelId: string } | null {
    const provider = this.provider();
    const secret = this.providerSecret(provider);
    const storedModel = this.repo.getPreference(provider === 'deepseek' ? 'deepseek_model' : 'openai_model');
    const envModel = provider === 'openai' ? process.env.OPENAI_MODEL : '';
    const modelId = resolveModel(provider, storedModel?.trim() || envModel);
    if (!secret || !modelId) {
      return null;
    }
    return { provider, secret, modelId };
  }

  private publish(notice: string): void {
    this.notice = notice;
    this.notify(notice);
  }

  private publishProgress(done: number, total: number, fileName: string, running: boolean): void {
    this.progress = { running, done, total, fileName };
    this.progressNotify(this.progress);
  }

  private idleRound(): ReturnType<typeof getRound> & object {
    return { id: 0, startedAt: Date.now(), scanned: 0, filed: 0, stayed: 0, failed: 0, dryRun: false };
  }
}
