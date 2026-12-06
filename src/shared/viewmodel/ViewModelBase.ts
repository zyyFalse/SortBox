/**
 * ViewModel 的公共底座。它不认识 React。
 * getState 在下一次 setState 之前必须返回同一个对象。
 */
export interface ViewModelBaseState {
  loading: boolean;
  error: string | null;
}

type Listener<State> = (state: State) => void;

export abstract class ViewModelBase<
  Param = void,
  State extends ViewModelBaseState = ViewModelBaseState
> {
  private state: State;
  private readonly listeners = new Set<Listener<State>>();

  protected constructor(initialState: State) {
    this.state = initialState;
  }

  getState(): State {
    return this.state;
  }

  subscribe(listener: Listener<State>): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setParameter(_param: Param): void {}

  dispose(): void {}

  protected setState(patch: Partial<State>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  protected captureError(error: unknown, fallback: string): void {
    const message = error instanceof Error && error.message ? error.message : fallback;
    this.setState({ error: message, loading: false } as Partial<State>);
  }
}
