import { watch, type FSWatcher } from 'chokidar';

/** 只负责通知监视目录有变化，不决定文件去向。 */
export class DirectoryWatch {
  private watcher: FSWatcher | null = null;

  start(directory: string, onChange: () => void): void {
    this.stop();
    this.watcher = watch(directory, { depth: 0, ignoreInitial: true });
    const notify = (): void => onChange();
    this.watcher.on('add', notify);
    this.watcher.on('change', notify);
  }

  stop(): void {
    void this.watcher?.close();
    this.watcher = null;
  }
}
