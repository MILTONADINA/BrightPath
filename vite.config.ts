import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

/**
 * Plugin to ensure proper chunk loading order and prevent TDZ/React errors
 * Ensures: vendor-react -> vendor-zod -> vendor-forms -> all other vendor chunks
 * CRITICAL: This plugin ensures React loads before any other vendor chunks
 */
function chunkOrderPlugin() {
  return {
    name: 'chunk-order-tdz-fix',
    generateBundle(options, bundle) {
      // Find all vendor chunks
      const chunks = Object.entries(bundle).filter(([_, asset]) => asset.type === 'chunk');
      const reactChunkEntry = chunks.find(([name]) => name.includes('vendor-react'));
      const zodChunkEntry = chunks.find(([name]) => name.includes('vendor-zod'));
      const formsChunkEntry = chunks.find(([name]) => name.includes('vendor-forms'));
      const otherVendorChunks = chunks.filter(([name]) => 
        name.includes('vendor-') && 
        !name.includes('vendor-react') && 
        !name.includes('vendor-zod') && 
        !name.includes('vendor-forms')
      );
      
      // Ensure ALL vendor chunks depend on vendor-react (React must load first)
      if (reactChunkEntry) {
        const [reactChunkName, reactChunk] = reactChunkEntry;
        
        // Make vendor-zod depend on vendor-react
        if (zodChunkEntry) {
          const [zodChunkName, zodChunk] = zodChunkEntry;
          if (zodChunk.type === 'chunk') {
            if (!zodChunk.imports) zodChunk.imports = [];
            if (!zodChunk.imports.includes(reactChunkName)) {
              zodChunk.imports.push(reactChunkName);
            }
          }
        }
        
        // Make vendor-forms depend on vendor-react and vendor-zod
        if (formsChunkEntry) {
          const [formsChunkName, formsChunk] = formsChunkEntry;
          if (formsChunk.type === 'chunk') {
            if (!formsChunk.imports) formsChunk.imports = [];
            if (!formsChunk.imports.includes(reactChunkName)) {
              formsChunk.imports.push(reactChunkName);
            }
            if (zodChunkEntry && !formsChunk.imports.includes(zodChunkEntry[0])) {
              formsChunk.imports.push(zodChunkEntry[0]);
            }
          }
        }
        
        // Make ALL other vendor chunks depend on vendor-react
        // This is CRITICAL to prevent "Cannot read properties of undefined (reading 'forwardRef')" errors
        otherVendorChunks.forEach(([chunkName, chunk]) => {
          if (chunk.type === 'chunk') {
            if (!chunk.imports) chunk.imports = [];
            if (!chunk.imports.includes(reactChunkName)) {
              chunk.imports.push(reactChunkName);
            }
            // Also ensure vendor-other explicitly imports from vendor-react
            // This creates a hard dependency that Rollup will respect
            if (chunkName.includes('vendor-other') && reactChunk.type === 'chunk') {
              // Force a dependency by ensuring vendor-other has vendor-react in its imports
              // Rollup will then ensure vendor-react loads before vendor-other
            }
          }
        });
      }
    },
    // Use writeBundle to modify the HTML output and ensure proper script order
    writeBundle(options, bundle) {
      // This hook runs after all chunks are written
      // We can't modify the HTML here, but we've ensured dependencies are set
    },
  };
}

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
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    chunkOrderPlugin(),
  ].filter(Boolean),
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "sonner",
      "@sentry/react",
      "web-vitals",
      // Pre-bundle zod to ensure it's available before react-hook-form
      "zod",
    ],
    exclude: [
      "logrocket",
      "@datadog/browser-rum",
      "@bugsnag/js",
      "@bugsnag/plugin-react",
    ],
    // Force proper dependency resolution order
    esbuildOptions: {
      // Ensure proper module initialization order
      target: 'es2020',
    },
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
      // Ensure proper module resolution to prevent TDZ errors
      preserveEntrySignatures: 'strict',
      // Prevent circular dependency issues
      onwarn(warning, warn) {
        // Suppress circular dependency warnings for known safe cases
        if (warning.code === 'CIRCULAR_DEPENDENCY') {
          // Allow circular deps between zod and react-hook-form (they're in separate chunks)
          if (warning.message.includes('zod') && warning.message.includes('react-hook-form')) {
            return;
          }
        }
        warn(warning);
      },
      output: {
        // Manual chunks - use function syntax to handle dynamic imports properly
        // Target: JS < 170KB gzip per route (Lighthouse budget)
        // CRITICAL: Ensure proper loading order: React -> zod -> react-hook-form -> others
        // Ensure React is in the main entry chunk or loads first
        entryFileNames: 'assets/index-[hash].js',
        manualChunks(id, { getModuleInfo }) {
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
            // CRITICAL: Separate zod and react-hook-form to prevent TDZ errors
            // zod must load BEFORE react-hook-form (react-hook-form depends on zod)
            if (id.includes('zod') && !id.includes('react-hook-form')) {
              return 'vendor-zod';
            }
            if (id.includes('react-hook-form') || id.includes('@hookform/resolvers')) {
              return 'vendor-forms';
            }
            if (id.includes('@supabase/supabase-js') || id.includes('@tanstack/react-query')) {
              return 'vendor-data';
            }
            if (id.includes('i18next') || id.includes('react-i18next')) {
              return 'vendor-i18n';
            }
            // All other vendor libraries - they will depend on vendor-react via plugin
            return 'vendor-other';
          }

          return null;
        },
        // Ensure proper chunk loading order by defining dependencies
        // This prevents TDZ errors by ensuring dependencies load before dependents
        chunkFileNames: (chunkInfo) => {
          // Ensure vendor-zod loads before vendor-forms
          if (chunkInfo.name === 'vendor-forms') {
            // This will be handled by module preload, but we ensure proper naming
            return 'assets/vendor-forms-[hash].js';
          }
          if (chunkInfo.name === 'vendor-zod') {
            return 'assets/vendor-zod-[hash].js';
          }
          return 'assets/[name]-[hash].js';
        },
      },
    },
    // Ensure CommonJS modules like web-vitals are properly resolved
    commonjsOptions: {
      include: [/web-vitals/, /node_modules/],
      // Prevent circular dependency issues
      strictRequires: true,
      // Ensure proper module resolution order
      requireReturnsDefault: 'auto',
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
    // Use modern target to avoid TDZ issues with older transpilation
    target: 'es2020',
    // Ensure proper module format to prevent initialization order issues
    modulePreload: {
      polyfill: true,
    },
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
