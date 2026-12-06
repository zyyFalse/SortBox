import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('filing', {
  invoke(method: string, args: unknown[]): Promise<unknown> {
    return ipcRenderer.invoke('filing:invoke', { method, args });
  },
  onNotice(listener: (notice: string) => void): () => void {
    const wrapped = (_event: unknown, notice: string): void => listener(notice);
    ipcRenderer.on('filing:notice', wrapped);
    return () => ipcRenderer.removeListener('filing:notice', wrapped);
  },
  onProgress(listener: (progress: { running: boolean; done: number; total: number; fileName: string }) => void): () => void {
    const wrapped = (_event: unknown, progress: { running: boolean; done: number; total: number; fileName: string }): void => listener(progress);
    ipcRenderer.on('filing:progress', wrapped);
    return () => ipcRenderer.removeListener('filing:progress', wrapped);
  }
});
