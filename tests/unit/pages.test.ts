import { describe, expect, it } from 'vitest';
import { MENU_LABEL, PAGE_KEYS } from '@shared/navigation/constants';
import type { FilingApi, MaterialDetail } from '@shared/types/api';
import { FileDetailViewModel, DashboardViewModel } from '@shared/viewmodel/DashboardViewModel';
import { MainViewModel } from '@shared/viewmodel/MainViewModel';

describe('pages', () => {
  it('keeps eleven entries and the folder menu', () => {
    expect(PAGE_KEYS.length).toBeGreaterThanOrEqual(11);
    expect(Object.values(MENU_LABEL)).toContain('文件夹');
    expect(Object.values(MENU_LABEL)).toContain('整理目录');
    expect(Object.values(MENU_LABEL).join('')).not.toContain('预设');
    expect(PAGE_KEYS).toContain('Folders');
    expect(PAGE_KEYS).toContain('Initialization');
  });

  it('shows the stay reason and does not keep tool output on the file model', async () => {
    const detail: MaterialDetail = {
      id: 1,
      fileName: 'a.xyz',
      currentPath: 'D:/watch/a.xyz',
      originPath: 'D:/watch/a.xyz',
      status: 'pending',
      stayReason: '证据不足以确定归宿',
      folderLabel: null,
      sizeBytes: 4,
    };
    const api = { getMaterial: () => Promise.resolve(detail) } as unknown as FilingApi;
    const vm = new FileDetailViewModel(api);
    vm.setParameter(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(vm.getState().detail?.stayReason).toBe('证据不足以确定归宿');
    expect(JSON.stringify(vm.getState()).includes('title:')).toBe(false);
  });

  it('opens the console and reports a missing directory instead of starting', async () => {
    const api = {
      dashboard: () => Promise.resolve({
        ready: false,
        notice: '',
        pendingCount: 0,
        folderCount: 0,
        watchDir: '',
        archiveRoot: 'D:/archive',
        dryRun: false,
        watching: false,
        rounds: []
      }),
      runNow: () => Promise.reject(new Error('还缺目录')),
      listFolders: () => Promise.resolve([]),
      listWatchFiles: () => Promise.resolve([]),
      listRounds: () => Promise.resolve([]),
      listPending: () => Promise.resolve([]),
      listMoves: () => Promise.resolve([]),
      listMaterials: () => Promise.resolve([])
    } as unknown as FilingApi;
    const vm = new MainViewModel(api);
    await vm.enter();
    expect(vm.getState().root).toBe('Main');
    expect(vm.getState().menu).toBe('Dashboard');
    await vm.dashboard.runNow();
    expect(vm.dashboard.getState().notice).toBe('还缺目录');
  });

  it('reloads the round list when the record page opens', async () => {
    let rounds = 0;
    const api = {
      dashboard: () => Promise.resolve({
        ready: true,
        notice: '',
        pendingCount: 0,
        folderCount: 0,
        watchDir: 'D:/in',
        archiveRoot: 'D:/out',
        dryRun: false,
        watching: false,
        progress: { running: false, done: 0, total: 0, fileName: '' },
        rounds: []
      }),
      listFolders: () => Promise.resolve([]),
      listWatchFiles: () => Promise.resolve([]),
      listRounds: () => {
        rounds += 1;
        return Promise.resolve([]);
      },
      listMaterials: () => Promise.resolve([])
    } as unknown as FilingApi;
    const vm = new MainViewModel(api);
    await vm.enter();
    const afterOpen = rounds;
    vm.navigateMenu('Logs');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(rounds).toBeGreaterThan(afterOpen);
    expect(vm.getState().menu).toBe('Logs');
  });

  it('saves a folder chosen in the dialog and leaves the path when the dialog is cancelled', async () => {
    let watch = '';
    let archive = '';
    const api = {
      pickDirectory: (title: string) => Promise.resolve(title === '要整理的目录' ? 'D:/in' : null),
      completeSetup: (nextWatch: string, nextArchive: string) => {
        watch = nextWatch;
        archive = nextArchive;
        return Promise.resolve();
      },
      dashboard: () => Promise.resolve({
        ready: Boolean(watch && archive),
        notice: '',
        pendingCount: 0,
        folderCount: 0,
        watchDir: watch,
        archiveRoot: archive,
        dryRun: false,
        watching: false,
        rounds: []
      })
    } as unknown as FilingApi;
    const vm = new DashboardViewModel(api);
    await vm.chooseDirectory('archive');
    expect(watch).toBe('');
    expect(vm.getState().archiveRoot).toBe('');
    await vm.chooseDirectory('watch');
    expect(watch).toBe('D:/in');
    expect(vm.getState().watchDir).toBe('D:/in');
    expect(vm.getState().notice).toBe('目录已保存');
  });
});
