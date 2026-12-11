import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/EnChord/',
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'scripts/**/*.test.ts'] },
});
