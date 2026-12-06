import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@shared': resolve('src/shared') }
  },
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      thresholds: {
        'src/shared/filing/decide.ts': { lines: 90, functions: 90 },
        'src/main/probe/natureProbe.ts': { lines: 80, functions: 80 },
        'src/main/agent/gate.ts': { lines: 80, functions: 80 }
      }
    }
  }
});
