import { BUSY_MESSAGE } from '../filing/settle';
import type { DirectoryWatch } from './watcher';

/** 监视打开后先等目录安静 waitMs。有文件变化就重新计时。每一轮结束后再等同样长的时间。 */
export const QUIET_WAIT_MS = 5 * 60 * 1000;

export class WatchSession {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private on = false;

  constructor(
    private readonly watch: DirectoryWatch,
    private readonly run: () => Promise<unknown>,
    private readonly waitMs: number
  ) {}

  start(directory: string): void {
    this.on = true;
    this.watch.start(directory, () => this.kick());
    this.kick();
  }

  stop(): void {
    this.on = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.watch.stop();
  }

  noteFinished(): void {
    if (!this.on) {
      return;
    }
    this.kick();
  }

  private kick(): void {
    if (!this.on) {
      return;
    }
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => {
      void this.fire();
    }, this.waitMs);
  }

  private async fire(): Promise<void> {
    this.timer = null;
    if (!this.on) {
      return;
    }
    try {
      await this.run();
    } catch (error) {
      if (!this.on) {
        return;
      }
      const message = error instanceof Error ? error.message : '';
      if (message === BUSY_MESSAGE) {
        this.kick();
      }
    }
  }
}
