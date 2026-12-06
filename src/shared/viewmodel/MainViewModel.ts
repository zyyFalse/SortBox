import { DEFAULT_MODEL_ID, modelChoices } from '@shared/filing/models';
import type { ContentNavigationService, MenuNavigationService, RootNavigationService } from '@shared/navigation/services';
import { ContentNavigationConstant, MenuNavigationConstant, RootNavigationConstant } from '@shared/navigation/constants';
import type { DiskFile, FilingApi, FolderRow, MaterialRow, RoundMoveRow, RoundPreviewRow, RoundRow } from '@shared/types/api';
import { ViewModelBase, type ViewModelBaseState } from './ViewModelBase';
import { DashboardViewModel, FileDetailViewModel } from './DashboardViewModel';

interface MainState extends ViewModelBaseState {
  root: string;
  menu: string;
  content: string | null;
  folders: FolderRow[];
  watchFiles: DiskFile[];
  folderFiles: DiskFile[];
  history: RoundRow[];
  inspected: DiskFile | null;
  materials: MaterialRow[];
  round: RoundRow | null;
  roundMoves: RoundMoveRow[];
  roundPreviews: RoundPreviewRow[];
  folder: FolderRow | null;
  keyword: string;
  modelId: string;
  modelProvider: 'openai' | 'deepseek';
  modelSecret: string;
  filingHint: string;
  modelNotice: string;
  modelChoices: Array<{ id: string; label: string }>;
}

/** 根、菜单、内容三层导航。文件详情通过 setParameter 接收编号。 */
export class MainViewModel
  extends ViewModelBase<void, MainState>
  implements RootNavigationService, MenuNavigationService, ContentNavigationService
{
  readonly dashboard: DashboardViewModel;
  readonly fileDetail: FileDetailViewModel;

  constructor(private readonly api: FilingApi) {
    super({
      loading: false,
      error: null,
      root: RootNavigationConstant.INITIALIZATION,
      menu: MenuNavigationConstant.DASHBOARD,
      content: null,
      folders: [],
      watchFiles: [],
      folderFiles: [],
      history: [],
      inspected: null,
      materials: [],
      round: null,
      roundMoves: [],
      roundPreviews: [],
      folder: null,
      keyword: '',
      modelId: DEFAULT_MODEL_ID,
      modelProvider: 'openai',
      modelSecret: '',
      filingHint: '',
      modelNotice: '',
      modelChoices: modelChoices('openai')
    });
    this.dashboard = new DashboardViewModel(api);
    this.fileDetail = new FileDetailViewModel(api);
  }

  async enter(): Promise<void> {
    this.navigateRoot(RootNavigationConstant.MAIN);
    await this.refresh();
  }

  async finishSetup(watchDir: string, archiveRoot: string): Promise<void> {
    await this.api.completeSetup(watchDir, archiveRoot);
    this.navigateRoot(RootNavigationConstant.MAIN);
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const [folders, watchFiles, history, materials] = await Promise.all([
      this.api.listFolders(),
      this.api.listWatchFiles(),
      this.api.listRounds(),
      this.api.listMaterials(this.getState().keyword)
    ]);
    this.setState({ folders, watchFiles, history, materials });
    await this.dashboard.refresh();
  }

  async search(keyword: string): Promise<void> {
    this.setState({ keyword });
    this.setState({ materials: await this.api.listMaterials(keyword) });
    this.navigateContent(ContentNavigationConstant.RESULT, keyword);
  }

  navigateRoot(key: string): void {
    this.setState({ root: key, content: null });
  }

  navigateMenu(key: string): void {
    this.setState({ menu: key, content: null, inspected: null, folderFiles: [] });
    if (key === MenuNavigationConstant.SETTINGS) {
      void this.loadModelSettings();
      return;
    }
    void this.refresh();
  }

  noteExternal(notice: string): void {
    this.dashboard.showNotice(notice);
    void this.refresh();
  }

  navigateContent(key: string, parameter: unknown): void {
    this.setState({ content: key });
    if (key === ContentNavigationConstant.FILE_DETAIL && isDiskFile(parameter)) {
      this.setState({ inspected: parameter });
    }
    if (key === ContentNavigationConstant.FILE_DETAIL && typeof parameter === 'number') {
      this.setState({ inspected: null });
      this.fileDetail.setParameter(parameter);
    }
    if (key === ContentNavigationConstant.FOLDER_DETAIL && typeof parameter === 'string') {
      void this.loadFolder(parameter);
    }
    if (key === ContentNavigationConstant.ROUND_DETAIL && typeof parameter === 'number') {
      void this.loadRound(parameter);
    }
  }

  goBack(): void {
    this.setState({ content: null, inspected: null });
  }

  setModelProvider(provider: string): void {
    const next = provider === 'deepseek' ? 'deepseek' : 'openai';
    const choices = modelChoices(next);
    this.setState({
      modelProvider: next,
      modelChoices: choices,
      modelId: choices[0]?.id ?? DEFAULT_MODEL_ID,
      modelSecret: ''
    });
  }

  setModelId(modelId: string): void {
    const chosen = modelChoices(this.getState().modelProvider).find((choice) => choice.id === modelId);
    if (chosen) {
      this.setState({ modelId: chosen.id });
    }
  }

  setModelSecret(secret: string): void {
    this.setState({ modelSecret: secret });
  }

  setFilingHint(hint: string): void {
    this.setState({ filingHint: hint });
  }

  async loadModelSettings(): Promise<void> {
    const settings = await this.api.getModelSettings();
    this.setState({
      modelProvider: settings.provider,
      modelId: settings.modelId,
      modelSecret: settings.secret,
      filingHint: settings.hint,
      modelChoices: settings.choices,
      modelNotice: ''
    });
  }

  async saveModelSettings(): Promise<void> {
    const { modelProvider, modelId, modelSecret, filingHint } = this.getState();
    try {
      await this.api.saveModelSettings(modelProvider, modelId, modelSecret, filingHint);
      const settings = await this.api.getModelSettings();
      this.setState({
        modelProvider: settings.provider,
        modelId: settings.modelId,
        modelSecret: settings.secret,
        filingHint: settings.hint,
        modelChoices: settings.choices,
        modelNotice: '已保存',
        error: null
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : '保存失败';
      this.setState({ modelNotice: message });
    }
  }

  private async loadFolder(directory: string): Promise<void> {
    const folder = this.getState().folders.find((item) => item.directory === directory) ?? null;
    const folderFiles = await this.api.listFolderFiles(directory);
    this.setState({ folder, folderFiles });
  }

  private async loadRound(id: number): Promise<void> {
    const [round, roundMoves, roundPreviews] = await Promise.all([
      this.api.getRound(id),
      this.api.listRoundMoves(id),
      this.api.listRoundPreview(id)
    ]);
    this.setState({ round, roundMoves, roundPreviews });
  }
}

function isDiskFile(value: unknown): value is DiskFile {
  return typeof value === 'object' && value !== null && 'path' in value && typeof value.path === 'string';
}
