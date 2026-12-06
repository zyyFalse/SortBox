import { ipcMain } from 'electron';
import type { FilingApi } from '@shared/types/api';

const METHODS: Array<keyof FilingApi> = [
  'getSetup',
  'completeSetup',
  'pickDirectory',
  'dashboard',
  'runNow',
  'stopRun',
  'setWatch',
  'setDryRun',
  'listFolders',
  'listFolderFiles',
  'listWatchFiles',
  'listRounds',
  'listPending',
  'listMoves',
  'listMaterials',
  'getMaterial',
  'getFolder',
  'getRound',
  'listRoundMoves',
  'listRoundPreview',
  'getModelSettings',
  'saveModelSettings'
];

export function registerIpc(api: FilingApi): void {
  ipcMain.removeHandler('filing:invoke');
  ipcMain.handle('filing:invoke', async (_event, payload: { method: keyof FilingApi; args: unknown[] }) => {
    if (!METHODS.includes(payload.method)) {
      throw new Error('未知方法');
    }
    switch (payload.method) {
      case 'getSetup':
        return api.getSetup();
      case 'completeSetup':
        return api.completeSetup(String(payload.args[0]), String(payload.args[1]));
      case 'pickDirectory':
        return api.pickDirectory(typeof payload.args[0] === 'string' ? payload.args[0] : '');
      case 'dashboard':
        return api.dashboard();
      case 'runNow':
        return api.runNow();
      case 'stopRun':
        return api.stopRun();
      case 'setWatch':
        return api.setWatch(payload.args[0] === true);
      case 'setDryRun':
        return api.setDryRun(payload.args[0] === true);
      case 'listFolders':
        return api.listFolders();
      case 'listFolderFiles':
        return api.listFolderFiles(typeof payload.args[0] === 'string' ? payload.args[0] : '');
      case 'listWatchFiles':
        return api.listWatchFiles();
      case 'listRounds':
        return api.listRounds();
      case 'listPending':
        return api.listPending();
      case 'listMoves':
        return api.listMoves();
      case 'listMaterials':
        return api.listMaterials(typeof payload.args[0] === 'string' ? payload.args[0] : '');
      case 'getMaterial':
        return api.getMaterial(Number(payload.args[0]));
      case 'getFolder':
        return api.getFolder(Number(payload.args[0]));
      case 'getRound':
        return api.getRound(Number(payload.args[0]));
      case 'listRoundMoves':
        return api.listRoundMoves(Number(payload.args[0]));
      case 'listRoundPreview':
        return api.listRoundPreview(Number(payload.args[0]));
      case 'getModelSettings':
        return api.getModelSettings();
      case 'saveModelSettings': {
        const providerArg = payload.args[0];
        const modelArg = payload.args[1];
        const secretArg = payload.args[2];
        const hintArg = payload.args[3];
        return api.saveModelSettings(
          typeof providerArg === 'string' ? providerArg : '',
          typeof modelArg === 'string' ? modelArg : '',
          typeof secretArg === 'string' ? secretArg : '',
          typeof hintArg === 'string' ? hintArg : undefined
        );
      }
      default:
        throw new Error('未知方法');
    }
  });
}
