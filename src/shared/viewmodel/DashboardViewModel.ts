import type { FilingApi, DashboardState, FilingProgress, MaterialDetail } from '@shared/types/api';
import { IDLE_PROGRESS } from '@shared/types/api';
import { ViewModelBase, type ViewModelBaseState } from './ViewModelBase';

interface DashState extends ViewModelBaseState, DashboardState {}

export class DashboardViewModel extends ViewModelBase<void, DashState> {
  constructor(private readonly api: FilingApi) {
    super({
      loading: true,
      error: null,
      ready: false,
      notice: '',
      pendingCount: 0,
      folderCount: 0,
      watchDir: '',
      archiveRoot: '',
      dryRun: false,
      watching: false,
      progress: { ...IDLE_PROGRESS },
      rounds: []
    });
  }

  async refresh(): Promise<void> {
    const next = await this.api.dashboard();
    this.setState({ ...next, loading: false, error: null });
  }

  async runNow(): Promise<void> {
    this.setState({ loading: true, error: null });
    try {
      await this.api.runNow();
    } catch (error) {
      const message = error instanceof Error ? error.message : '整理失败';
      this.setState({ notice: message, loading: false });
      return;
    }
    await this.refresh();
  }

  showNotice(notice: string): void {
    this.setState({ notice });
  }

  showProgress(progress: FilingProgress): void {
    this.setState({ progress });
  }

  async stopRun(): Promise<void> {
    await this.api.stopRun();
    this.setState({ notice: this.getState().notice });
    await this.refresh();
  }

  async setWatch(on: boolean): Promise<void> {
    try {
      await this.api.setWatch(on);
      await this.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : '监视没有打开';
      this.setState({ notice: message });
    }
  }

  async chooseDirectory(which: 'watch' | 'archive'): Promise<void> {
    const title = which === 'watch' ? '要整理的目录' : '整理后的目录';
    const picked = await this.api.pickDirectory(title);
    if (!picked) {
      return;
    }
    const current = this.getState();
    const watchDir = which === 'watch' ? picked : current.watchDir;
    const archiveRoot = which === 'archive' ? picked : current.archiveRoot;
    this.setState({ watchDir, archiveRoot });
    await this.api.completeSetup(watchDir.trim(), archiveRoot.trim());
    await this.refresh();
    this.setState({ notice: '目录已保存' });
  }

  async setDryRun(on: boolean): Promise<void> {
    await this.api.setDryRun(on);
    await this.refresh();
  }
}

interface FileState extends ViewModelBaseState {
  detail: MaterialDetail | null;
}

export class FileDetailViewModel extends ViewModelBase<number, FileState> {
  constructor(private readonly api: FilingApi) {
    super({ loading: true, error: null, detail: null });
  }

  override setParameter(id: number): void {
    void this.load(id);
  }

  private async load(id: number): Promise<void> {
    const detail = await this.api.getMaterial(id);
    this.setState({ detail, loading: false, error: null });
  }
}
