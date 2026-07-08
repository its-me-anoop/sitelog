import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// `server-only` throws unconditionally when actually executed (its real
// purpose is enforced by Next.js's bundler resolution, which swaps it for a
// no-op only in server bundles) — under plain Node/jsdom in Vitest it would
// throw on every import of a module that transitively imports it (composition
// root, authorize, session, etc.). No-op it here, once, for every test file.
vi.mock('server-only', () => ({}));

// `vitest.config.mts` doesn't set `test.globals: true`, so Testing
// Library's automatic per-test `afterEach(cleanup)` (which only registers
// itself when it detects a global `afterEach`) never fires — component
// tests would otherwise accumulate DOM across `it()` blocks in the same
// file. Registered explicitly here instead of flipping on `globals` for
// the whole suite.
afterEach(() => {
  cleanup();
});
