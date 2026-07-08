import { defineConfig } from 'vitest/config';

/**
 * Separate config for the Firestore rules emulator suite (ARCHITECTURE.md
 * §10). Deliberately not merged into `vitest.config.mts`: these tests need
 * a live Firestore emulator (`firebase emulators:exec`, see the `test:rules`
 * script and `.github/workflows/ci.yml`'s `rules-emulator` job) and a plain
 * `node` environment, not jsdom — running them under the default config
 * would make `pnpm --filter @sitelog/web test` silently require an
 * emulator to be running, or fail without one.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/rules/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // Every file in this suite shares one live Firestore emulator + one
    // project id, and each file's `beforeEach` calls `clearFirestore()`.
    // Vitest's default file-level parallelism would let one file's
    // clearFirestore() race another file's in-flight reads/writes, causing
    // spurious rules-evaluation errors that have nothing to do with the
    // rules themselves — confirmed by these exact tests being 100% green
    // in isolation and flaky only when run alongside sibling files.
    fileParallelism: false,
  },
});
