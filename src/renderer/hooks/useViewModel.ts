import { useCallback, useSyncExternalStore } from 'react';
import type { ViewModelBaseState } from '@shared/viewmodel/ViewModelBase';

interface ReadableModel<State extends ViewModelBaseState> {
  subscribe(listener: (state: State) => void): () => void;
  getState(): State;
}

export function useViewModel<State extends ViewModelBaseState>(vm: ReadableModel<State>): State {
  const subscribe = useCallback((listener: () => void): (() => void) => vm.subscribe(listener), [vm]);
  return useSyncExternalStore(subscribe, () => vm.getState());
}
