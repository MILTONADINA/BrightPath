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
    pool: 'threads',
    // Vitest 4: poolOptions removed, thread settings configured at pool level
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
      // @mui/utils is a transitive dep of @mui/material but not directly installed;
      // resolve it from the pnpm store so tests that import it can resolve correctly.
      '@mui/utils': path.resolve(__dirname, '../../node_modules/.pnpm/@mui+utils@7.3.9_@types+react@18.3.27_react@18.3.1/node_modules/@mui/utils'),
    },
  },
});
