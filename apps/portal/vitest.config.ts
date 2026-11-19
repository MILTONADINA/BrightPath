import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig({
  // Tests use fixtures only; never load developer environment files/secrets.
  envDir: false,
  plugins: [react()],
  test: {
    globals: false,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup/setup-tests.ts'],
    // FR-005: missing session-mode config resolves to the BFF. The existing
    // suites exercise the documented dev/test-only supabase-js path, so the
    // test build opts into it explicitly; FR-005 tests pass their own inputs.
    env: { VITE_PORTAL_SESSION_MODE: 'supabase-direct-transitional' },
    include: ['src/**/*.test.{ts,tsx}'],
    // Playwright specs live in e2e/ and are excluded here. `src/tests/e2e/**`
    // is kept as a guard: that directory previously held BOTH a vitest file
    // (smoke.test.ts — matched the include but was killed by this exclude) and
    // a playwright file (offline.spec.ts — outside playwright's testDir), so
    // neither ran under any runner. They now live where their runner looks
    // (src/tests/ and e2e/ respectively) and the directory is gone; the pattern
    // stays so re-creating it cannot silently swallow a suite again.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**', 'playwright-report/**', 'src/tests/e2e/**'],
    testTimeout: 30000, // 30 seconds default timeout (increased for complex async tests)
    hookTimeout: 10000, // 10 seconds for hooks (increased to handle async cleanup)
    teardownTimeout: 10000, // 10 seconds for teardown (increased to handle async cleanup)
    // Force exit after tests complete to prevent hanging
    forceRerunTriggers: [],
    // Forks give each test file a dedicated process, so leaked timers /
    // unresolved promises / event listeners from one file can't starve the
    // next. Threads pool accumulated pressure caused CI shard hangs even
    // with --no-file-parallelism.
    pool: 'forks',
    // Cap concurrent forks to keep CI memory stable (GitHub runners have
    // ~7 GB). Vitest 4 exposes this as the pool-independent maxWorkers
    // option; a `forks`/`poolOptions.forks` block is not a supported config
    // key and is silently ignored. The full jsdom corpus remains stable only
    // with one worker in CI: two workers can lose a late fork to the host's
    // process-start timeout after thousands of isolated files. Developers
    // retain two workers outside CI for a faster feedback loop.
    maxWorkers: process.env.CI ? 1 : 2,
    isolate: true,
    // Ensure process exits after tests
    bail: 0, // Don't bail on first failure
    watch: false, // Disable watch mode for CI/automated runs
    // Run accessibility tests sequentially to avoid axe conflicts
    fileParallelism: true,
    sequence: {
      shuffle: false,
      concurrent: false, // Disable concurrent to prevent hanging issues
      // Run a11y tests sequentially to avoid axe conflicts
      hooks: 'stack',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      // Instrument the complete production surface, including files no test
      // imports. Without include, Vitest/V8 silently omits untouched files and
      // coverage can improve merely because the denominator shrank.
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'node_modules/',
        'src/tests/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/mockData',
        '**/*.test.{ts,tsx}',
        'src/tests/ux/harness/**',
      ],
      // RATCHET-ONLY floor (audit 2026-06-10, finding CQ-4). The previous
      // 90/90/90/80 was dead-letter: measured coverage is 62.24/54.14/59.86/
      // 46.15 (lines/functions/statements/branches), so `test:coverage` ALWAYS
      // failed and CI ran shards with --no-coverage — the gate gated nothing.
      // These floors sit just under the measured baseline so the command is
      // green and any REGRESSION fails. Raise them as coverage improves;
      // NEVER lower them. Target remains 90/90/90/80 (tracked in TECH_DEBT).
      thresholds: {
        lines: 62,
        functions: 54,
        statements: 59,
        branches: 46,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // uuid is not installed in this project — provide a stub for tests
      'uuid': path.resolve(__dirname, './src/tests/setup/uuid-stub.ts'),
      // @mui/utils is now a direct dep in package.json — no hard-coded
      // pnpm virtual-store alias needed. Regular resolution handles it
      // in both dev and prod builds.
    },
  },
});
