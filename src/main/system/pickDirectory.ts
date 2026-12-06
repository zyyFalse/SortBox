/**
 * 弹出系统的选择文件夹窗口。只能在主进程调用。
 */
import { createRequire } from 'node:module';

const nodeRequire = createRequire(import.meta.url);

interface OpenResult {
  canceled: boolean;
  filePaths: string[];
}

interface ElectronDialog {
  dialog: {
    showOpenDialog(
      window: unknown,
      options: { title: string; properties: string[] }
    ): Promise<OpenResult>;
  };
  BrowserWindow: {
    getFocusedWindow(): unknown;
    getAllWindows(): unknown[];
  };
}

function electron(): ElectronDialog {
  return nodeRequire('electron') as ElectronDialog;
}

/** 用户取消时返回 null。 */
export async function pickDirectory(title: string): Promise<string | null> {
  const windows = electron().BrowserWindow;
  const host = windows.getFocusedWindow() ?? windows.getAllWindows()[0];
  const result = await electron().dialog.showOpenDialog(host, {
    title,
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0] ?? null;
}
