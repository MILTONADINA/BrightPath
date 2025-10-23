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
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.VITE_SUPABASE_URL ?? 'https://ffvsnhehnjdgowbubxub.supabase.co'),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A'),
    'import.meta.env.VITE_SUPABASE_PROJECT_ID': JSON.stringify(process.env.VITE_SUPABASE_PROJECT_ID ?? 'ffvsnhehnjdgowbubxub'),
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
        // Manual chunks for optimal code splitting
        manualChunks: (id) => {
          // Vendor chunks
          if (id.includes('node_modules')) {
            // React ecosystem
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
              return 'react-vendor';
            }
            // UI libraries
            if (id.includes('@radix-ui') || id.includes('recharts') || id.includes('sonner')) {
              return 'ui-vendor';
            }
            // Form libraries
            if (id.includes('react-hook-form') || id.includes('zod')) {
              return 'form-vendor';
            }
            // Supabase & query
            if (id.includes('@supabase') || id.includes('@tanstack/react-query')) {
              return 'data-vendor';
            }
            // i18n
            if (id.includes('i18next') || id.includes('react-i18next')) {
              return 'i18n-vendor';
            }
            // Other vendors
            return 'vendor';
          }
          
          // Route-based chunks
          if (id.includes('src/pages/')) {
            // Admin routes
            if (id.includes('src/pages/admin/')) return 'routes-admin';
            // Principal routes
            if (id.includes('src/pages/principal/')) return 'routes-principal';
            // Teacher routes
            if (id.includes('src/pages/teacher/')) return 'routes-teacher';
            // HOD routes
            if (id.includes('src/pages/hod/')) return 'routes-hod';
            // Finance routes
            if (id.includes('src/pages/finance/')) return 'routes-finance';
            // Parent routes
            if (id.includes('src/pages/parent/')) return 'routes-parent';
            // Student routes
            if (id.includes('src/pages/student/')) return 'routes-student';
            // Owner routes
            if (id.includes('src/pages/owner/')) return 'routes-owner';
            // Exam routes
            if (id.includes('src/pages/exam/')) return 'routes-exam';
            // Analytics routes
            if (id.includes('src/pages/analytics/')) return 'routes-analytics';
            // Communication routes
            if (id.includes('src/pages/communication/')) return 'routes-communication';
            // Security routes
            if (id.includes('src/pages/security/')) return 'routes-security';
            // Platform routes
            if (id.includes('src/pages/platform/')) return 'routes-platform';
            // Onboarding routes
            if (id.includes('src/pages/onboarding/')) return 'routes-onboarding';
            // Other pages
            return 'routes-common';
          }
          
          // Component chunks
          if (id.includes('src/components/')) {
            // Charts and visualization
            if (id.includes('src/components/charts/') || id.includes('src/components/analytics/')) {
              return 'components-charts';
            }
            // Forms
            if (id.includes('src/components/forms/')) return 'components-forms';
            // Common components stay in main bundle for better caching
          }
        },
      },
    },
    // Optimize chunk size
    // Silence large vendor chunk warnings in CI/production builds
    chunkSizeWarningLimit: 3000,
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
    setupFiles: ['./src/tests/setup.ts'],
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
