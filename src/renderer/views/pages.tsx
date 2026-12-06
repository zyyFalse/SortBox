import { type FunctionComponent } from 'react';
import { PAGE_KEYS, MENU_LABEL, MENU_ORDER } from '@shared/navigation/constants';
import type { MainViewModel } from '@shared/viewmodel/MainViewModel';
import { useViewModel } from '../hooks/useViewModel';
import type { ViewLocator } from '../services/ViewLocator';
import { DashboardView } from './DashboardView';
import { FolderView, LibraryView, LogView, PendingView, SettingsView } from './ListViews';
import { FileDetailView, FolderDetailView, ResultView, RoundDetailView } from './DetailViews';

function InitializationView(): JSX.Element {
  return (
    <section className="page">
      <h1>初始化</h1>
      <p>目录在控制台填写。</p>
    </section>
  );
}

const views: Record<(typeof PAGE_KEYS)[number], FunctionComponent<{ vm: object }>> = {
  Initialization: InitializationView,
  Dashboard: DashboardView,
  Pending: PendingView,
  Logs: LogView,
  Library: LibraryView,
  Folders: FolderView,
  Settings: SettingsView,
  FolderDetail: FolderDetailView,
  FileDetail: FileDetailView,
  RoundDetail: RoundDetailView,
  Result: ResultView
};

export function registerPages(locator: ViewLocator): void {
  for (const key of PAGE_KEYS) {
    const view = views[key];
    locator.register(key, view);
  }
}

export function Shell({ vm }: { vm: MainViewModel }): JSX.Element {
  const state = useViewModel(vm);
  const contentKey = state.content ?? state.menu;
  const Page = views[contentKey as keyof typeof views] ?? DashboardView;
  return (
    <div className="shell">
      <nav>
        <p className="brand">分拣匣</p>
        {MENU_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            className={key === state.menu ? 'active' : ''}
            onClick={() => vm.navigateMenu(key)}
          >
            {MENU_LABEL[key]}
          </button>
        ))}
      </nav>
      <main>
        <Page vm={vm} />
      </main>
    </div>
  );
}
