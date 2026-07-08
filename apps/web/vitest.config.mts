import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    // Rules tests need a live Firestore emulator (see vitest.rules.config.mts
    // + `test:rules`) and must never run as part of the plain `test` script
    // — `pnpm --filter @sitelog/web test` has to stay emulator-free.
    exclude: ['**/node_modules/**', 'test/rules/**'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
