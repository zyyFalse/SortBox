import type { FilingApi } from '@shared/types/api';

export class IpcFilingApi implements FilingApi {
  constructor(private readonly bridge: { invoke(method: string, args: unknown[]): Promise<unknown> }) {}

  getSetup(): ReturnType<FilingApi['getSetup']> {
    return this.bridge.invoke('getSetup', []) as ReturnType<FilingApi['getSetup']>;
  }
  completeSetup(watchDir: string, archiveRoot: string): ReturnType<FilingApi['completeSetup']> {
    return this.bridge.invoke('completeSetup', [watchDir, archiveRoot]) as ReturnType<FilingApi['completeSetup']>;
  }
  pickDirectory(title: string): ReturnType<FilingApi['pickDirectory']> {
    return this.bridge.invoke('pickDirectory', [title]) as ReturnType<FilingApi['pickDirectory']>;
  }
  dashboard(): ReturnType<FilingApi['dashboard']> {
    return this.bridge.invoke('dashboard', []) as ReturnType<FilingApi['dashboard']>;
  }
  runNow(): ReturnType<FilingApi['runNow']> {
    return this.bridge.invoke('runNow', []) as ReturnType<FilingApi['runNow']>;
  }
  stopRun(): ReturnType<FilingApi['stopRun']> {
    return this.bridge.invoke('stopRun', []) as ReturnType<FilingApi['stopRun']>;
  }
  setWatch(on: boolean): ReturnType<FilingApi['setWatch']> {
    return this.bridge.invoke('setWatch', [on]) as ReturnType<FilingApi['setWatch']>;
  }
  setDryRun(on: boolean): ReturnType<FilingApi['setDryRun']> {
    return this.bridge.invoke('setDryRun', [on]) as ReturnType<FilingApi['setDryRun']>;
  }
  listFolders(): ReturnType<FilingApi['listFolders']> {
    return this.bridge.invoke('listFolders', []) as ReturnType<FilingApi['listFolders']>;
  }
  listFolderFiles(directory: string): ReturnType<FilingApi['listFolderFiles']> {
    return this.bridge.invoke('listFolderFiles', [directory]) as ReturnType<FilingApi['listFolderFiles']>;
  }
  listWatchFiles(): ReturnType<FilingApi['listWatchFiles']> {
    return this.bridge.invoke('listWatchFiles', []) as ReturnType<FilingApi['listWatchFiles']>;
  }
  listRounds(): ReturnType<FilingApi['listRounds']> {
    return this.bridge.invoke('listRounds', []) as ReturnType<FilingApi['listRounds']>;
  }
  listPending(): ReturnType<FilingApi['listPending']> {
    return this.bridge.invoke('listPending', []) as ReturnType<FilingApi['listPending']>;
  }
  listMoves(): ReturnType<FilingApi['listMoves']> {
    return this.bridge.invoke('listMoves', []) as ReturnType<FilingApi['listMoves']>;
  }
  listMaterials(keyword: string): ReturnType<FilingApi['listMaterials']> {
    return this.bridge.invoke('listMaterials', [keyword]) as ReturnType<FilingApi['listMaterials']>;
  }
  getMaterial(id: number): ReturnType<FilingApi['getMaterial']> {
    return this.bridge.invoke('getMaterial', [id]) as ReturnType<FilingApi['getMaterial']>;
  }
  getFolder(id: number): ReturnType<FilingApi['getFolder']> {
    return this.bridge.invoke('getFolder', [id]) as ReturnType<FilingApi['getFolder']>;
  }
  getRound(id: number): ReturnType<FilingApi['getRound']> {
    return this.bridge.invoke('getRound', [id]) as ReturnType<FilingApi['getRound']>;
  }
  listRoundMoves(roundId: number): ReturnType<FilingApi['listRoundMoves']> {
    return this.bridge.invoke('listRoundMoves', [roundId]) as ReturnType<FilingApi['listRoundMoves']>;
  }
  listRoundPreview(roundId: number): ReturnType<FilingApi['listRoundPreview']> {
    return this.bridge.invoke('listRoundPreview', [roundId]) as ReturnType<FilingApi['listRoundPreview']>;
  }
  getModelSettings(): ReturnType<FilingApi['getModelSettings']> {
    return this.bridge.invoke('getModelSettings', []) as ReturnType<FilingApi['getModelSettings']>;
  }
  saveModelSettings(provider: string, modelId: string, secret: string, hint?: string): ReturnType<FilingApi['saveModelSettings']> {
    const args = typeof hint === 'string' ? [provider, modelId, secret, hint] : [provider, modelId, secret];
    return this.bridge.invoke('saveModelSettings', args) as ReturnType<FilingApi['saveModelSettings']>;
  }
}
