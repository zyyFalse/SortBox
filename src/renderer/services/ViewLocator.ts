import type { FunctionComponent } from 'react';

export class ViewLocator {
  private readonly views = new Map<string, FunctionComponent<{ vm: object }>>();

  register(key: string, view: FunctionComponent<{ vm: object }>): void {
    this.views.set(key, view);
  }

  resolve(key: string): FunctionComponent<{ vm: object }> {
    const view = this.views.get(key);
    if (!view) {
      throw new Error(`未注册的视图：${key}`);
    }
    return view;
  }

  keys(): string[] {
    return [...this.views.keys()];
  }
}
