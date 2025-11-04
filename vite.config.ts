import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

/**
 * Vite Configuration
 *
 * This file configures the Vite build tool and dev server.
 * Vite is a fast build tool for modern web projects.
 *
 * Key configurations:
 * - Server: Development server settings (host, port)
 * - Plugins: React support + component tagging for Lovable
 * - Resolve: Path aliases (@/ maps to /src)
 * - Build: Production build optimizations
 * - Test: Vitest unit testing configuration
 *
 * Learn more: https://vitejs.dev/config/
 */
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "sonner",
      "@sentry/react",
    ],
    exclude: [
      "logrocket",
      "@datadog/browser-rum",
      "@bugsnag/js",
      "@bugsnag/plugin-react",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"],
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.VITE_SUPABASE_URL),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(process.env.VITE_SUPABASE_PUBLISHABLE_KEY),
    'import.meta.env.VITE_SUPABASE_PROJECT_ID': JSON.stringify(process.env.VITE_SUPABASE_PROJECT_ID),
  },
  build: {
    rollupOptions: {
      // Externalize optional monitoring packages (not Sentry - needs to be bundled)
      external: [
        "logrocket",
        "@datadog/browser-rum",
        "@bugsnag/js",
        "@bugsnag/plugin-react",
      ],
      output: {
        // Manual chunks - use object syntax for proper dependency ordering
        // This ensures React loads before UI libs that depend on it
        manualChunks: {
          // Single vendor chunk with React + UI deps to avoid parallel load race
          'vendor-ui': ['react', 'react-dom', 'react-router-dom', 'sonner'],
          // Form libraries
          'vendor-forms': ['react-hook-form', 'zod'],
          // Data/query
          'vendor-data': ['@supabase/supabase-js', '@tanstack/react-query'],
          // i18n
          'vendor-i18n': ['i18next', 'react-i18next'],
        },
      },
    },
    // Optimize chunk size
    // Reduced from 3000 to 2500 for better performance
    chunkSizeWarningLimit: 2500,
    // Source maps for production debugging
    sourcemap: false,
    // Use Terser in production to avoid TDZ/ordering issues in complex vendor chunks
    minify: 'terser',
    terserOptions: {
      compress: { passes: 1, defaults: true },
      mangle: { safari10: true },
      keep_fnames: true,
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup/setup-tests.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}'],
    exclude: ['src/tests/e2e/**/*.test.ts', 'node_modules/**', 'dist/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'src/tests/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/mockData',
        'dist/',
      ],
    },
  },
}));
