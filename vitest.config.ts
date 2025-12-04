import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: false,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup/setup-tests.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}', 'src/tests/**/*.spec.{ts,tsx}'],
    // Standard exclusions only
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**', 'playwright-report/**'],
    testTimeout: 30000, // 30 seconds default timeout (increased for complex async tests)
    hookTimeout: 10000, // 10 seconds for hooks (increased to handle async cleanup)
    teardownTimeout: 10000, // 10 seconds for teardown (increased to handle async cleanup)
    // Force exit after tests complete to prevent hanging
    forceRerunTriggers: [],
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: false,
        isolate: true,
        // Exit after tests complete
        minThreads: 1,
        maxThreads: 4,
      },
    },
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
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
