import { readFileSync } from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { dataDirFromUserData, dbFileIn } from './core/paths';
import { Database } from './storage/sqlite/Database';
import { FilingApp } from './app/FilingApp';
import { registerIpc } from './ipc/register';

const locked = app.requestSingleInstanceLock();
if (!locked) {
  app.quit();
}

app.setName('SortboxFork');

const dataOverride = process.env.SORTBOX_USER_DATA;
if (dataOverride) {
  app.setPath('userData', dataOverride);
}

if (locked) {
  let database: Database | null = null;
  let filing: FilingApp | null = null;

  void app.whenReady().then(() => {
    loadProjectEnv();
    database = new Database(dbFileIn(dataDirFromUserData(app.getPath('userData'))));
    filing = new FilingApp(database);
    registerIpc(filing);
    const window = new BrowserWindow({
      width: 1100,
      height: 720,
      title: '分拣匣',
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    filing.setNotifier((notice) => {
      if (!window.isDestroyed()) {
        window.webContents.send('filing:notice', notice);
      }
    });
    filing.setProgressNotifier((progress) => {
      if (!window.isDestroyed()) {
        window.webContents.send('filing:progress', progress);
      }
    });
    const devUrl = process.env['ELECTRON_RENDERER_URL'];
    if (devUrl) {
      void window.loadURL(devUrl);
    } else {
      void window.loadFile(path.join(__dirname, '../renderer/index.html'));
    }
  });

  app.on('will-quit', () => {
    filing?.stopWatch();
    database?.close();
  });
}

/** 只补上进程里还没有的变量。已有的环境变量优先。 */
function loadProjectEnv(): void {
  let text = '';
  try {
    text = readFileSync(path.join(process.cwd(), '.env'), 'utf8');
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq <= 0) {
      continue;
    }
    const name = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[name] === undefined) {
      process.env[name] = value;
    }
  }
}
