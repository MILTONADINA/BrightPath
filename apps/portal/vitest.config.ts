import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: false,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup/setup-tests.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}'],
    // Standard exclusions only - exclude e2e Playwright tests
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
    // Vitest 4 moved `poolOptions` to top-level — `forks` is now a
    // sibling of `pool` with the same shape as the old
    // `poolOptions.forks` (https://vitest.dev/guide/migration#pool-rework).
    forks: {
      // Cap concurrent forks to keep CI memory stable (GitHub runners
      // have ~7 GB). Without a cap, vitest spawns one fork per CPU and
      // the orchestrator's accumulated result state triggers heap-limit
      // OOMs even at 8 GB.
      maxForks: 2,
      minForks: 1,
    },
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
      exclude: [
        'node_modules/',
        'src/tests/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/mockData',
        '**/*.test.{ts,tsx}',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        statements: 90,
        branches: 80,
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
