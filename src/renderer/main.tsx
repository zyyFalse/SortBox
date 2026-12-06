import { createRoot } from 'react-dom/client';
import { bootstrap } from './AppBootstrap';
import { IpcFilingApi } from './services/IpcFilingApi';
import './styles/app.css';

const bridge = window.filing;
const root = document.getElementById('root');
if (root && bridge) {
  const started = bootstrap(new IpcFilingApi(bridge));
  bridge.onNotice((notice) => started.vm.noteExternal(notice));
  bridge.onProgress((progress) => started.vm.dashboard.showProgress(progress));
  createRoot(root).render(started.view);
}
