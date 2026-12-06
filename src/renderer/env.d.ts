interface FilingBridge {
  invoke(method: string, args: unknown[]): Promise<unknown>;
  onNotice(listener: (notice: string) => void): () => void;
  onProgress(listener: (progress: { running: boolean; done: number; total: number; fileName: string }) => void): () => void;
}

declare global {
  interface Window {
    filing: FilingBridge;
  }
}

export {};
