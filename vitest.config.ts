import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: false,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup/setup-tests.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    // Standard exclusions only
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**', 'playwright-report/**'],
    testTimeout: 60000, // Increase default timeout to 60 seconds for accessibility tests
    // Run accessibility tests sequentially to avoid axe conflicts
    fileParallelism: true,
    sequence: {
      shuffle: false,
      concurrent: false, // Run tests sequentially to avoid axe conflicts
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
