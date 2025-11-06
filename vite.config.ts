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
      "web-vitals",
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
  // Note: Vite automatically injects import.meta.env.VITE_* variables at build time
  // No need to manually define them here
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
        // Manual chunks - use function syntax to handle dynamic imports properly
        // Target: JS < 170KB gzip per route (Lighthouse budget)
        // CRITICAL: Ensure React loads before all other vendor chunks
        manualChunks(id) {
          // Route-based code splitting for better performance
          if (id.includes('/routes/') || id.includes('/pages/')) {
            const routeMatch = id.match(/\/(routes|pages)\/([^/]+)/);
            if (routeMatch) {
              const routeName = routeMatch[2];
              return `route-${routeName}`;
            }
          }

          // Handle web-vitals dynamic import
          if (id.includes('web-vitals')) {
            return 'vendor-web-vitals';
          }

          // Handle vendor chunks - React MUST be in its own chunk that loads first
          if (id.includes('node_modules')) {
            // React and react-dom MUST be together and load first
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('\\react\\') || id.includes('\\react-dom\\')) {
              return 'vendor-react';
            }
            // React Router and other React-dependent UI libraries
            if (id.includes('react-router') || id.includes('sonner')) {
              return 'vendor-ui';
            }
            if (id.includes('react-hook-form') || id.includes('zod')) {
              return 'vendor-forms';
            }
            if (id.includes('@supabase/supabase-js') || id.includes('@tanstack/react-query')) {
              return 'vendor-data';
            }
            if (id.includes('i18next') || id.includes('react-i18next')) {
              return 'vendor-i18n';
            }
            return 'vendor-other';
          }

          return null;
        },
      },
    },
    // Ensure CommonJS modules like web-vitals are properly resolved
    commonjsOptions: {
      include: [/web-vitals/, /node_modules/],
    },
    // Optimize chunk size
    // Reduced from 3000 to 2500 for better performance
    // Target: JS < 170KB gzip per route (Lighthouse budget)
    chunkSizeWarningLimit: 2500,
    // Source maps for production debugging
    sourcemap: false,
    // Use esbuild minify instead of Terser to avoid TDZ/ordering issues
    // esbuild handles variable hoisting and circular dependencies better
    minify: 'esbuild',
    // Alternative: Use terser with safer options if esbuild doesn't work
    // minify: 'terser',
    // terserOptions: {
    //   compress: { 
    //     passes: 1, 
    //     defaults: true,
    //     hoist_funs: false,  // Disable function hoisting to avoid TDZ issues
    //     hoist_vars: false,  // Disable variable hoisting to avoid TDZ issues
    //   },
    //   mangle: { 
    //     safari10: true,
    //     reserved: ['React', 'ReactDOM'],  // Preserve React names
    //   },
    //   keep_fnames: true,
    // },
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
