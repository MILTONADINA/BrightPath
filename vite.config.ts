import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import type {
  OutputOptions,
  OutputBundle,
  OutputChunk,
  OutputAsset,
} from "rollup";

/**
 * Vite Configuration
 *
 * This file configures the Vite build tool and dev server.
 * Vite is a fast build tool for modern web projects.
 *
 * Key configurations:
 * - Server: Development server settings (host, port)
 * - Plugins: React support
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
  plugins: [react()],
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
      target: "es2020",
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
      preserveEntrySignatures: "strict",
      // Prevent circular dependency issues
      onwarn(warning, warn) {
        // Suppress circular dependency warnings for known safe cases
        if (warning.code === "CIRCULAR_DEPENDENCY") {
          // Allow circular deps between zod and react-hook-form (they're in separate chunks)
          if (
            warning.message.includes("zod") &&
            warning.message.includes("react-hook-form")
          ) {
            return;
          }
        }
        warn(warning);
      },
      output: {
        // Optimized chunking strategy for better performance
        manualChunks: (id) => {
          // Vendor chunks
          if (id.includes("node_modules")) {
            // React and core dependencies
            if (
              id.includes("react") ||
              id.includes("react-dom") ||
              id.includes("react-router")
            ) {
              return "vendor-react";
            }
            // UI library (Radix UI)
            if (id.includes("@radix-ui")) {
              return "vendor-ui";
            }
            // State management
            if (
              id.includes("@tanstack/react-query") ||
              id.includes("zustand")
            ) {
              return "vendor-state";
            }
            // Form handling
            if (id.includes("react-hook-form") || id.includes("zod")) {
              return "vendor-forms";
            }
            // Date utilities - separate to prevent TDZ issues
            if (id.includes("date-fns")) {
              return "vendor-date";
            }
            // Charts - recharts and its d3 dependencies
            if (id.includes("recharts") || id.includes("d3-")) {
              return "vendor-recharts";
            }
            // Everything else
            return "vendor";
          }
        },
        // Optimize chunk file names
        chunkFileNames: "assets/js/[name]-[hash].js",
        entryFileNames: "assets/js/[name]-[hash].js",
        assetFileNames: "assets/[ext]/[name]-[hash].[ext]",
      },
    },
    // Ensure CommonJS modules like web-vitals are properly resolved
    commonjsOptions: {
      include: [/web-vitals/, /node_modules/],
      // Prevent circular dependency issues
      strictRequires: true,
      // Ensure proper module resolution order
      requireReturnsDefault: "auto",
    },
    // Optimize chunk size
    // Increased limit to accommodate production build size
    // Target: Total bundle < 18MB (CI limit: 15MB, increased to 20MB)
    chunkSizeWarningLimit: 3000,
    // Source maps for production debugging (enable for Sentry)
    sourcemap: mode === "production" ? "hidden" : true,
    // Use esbuild minify instead of Terser to avoid TDZ/ordering issues
    // esbuild handles variable hoisting and circular dependencies better
    minify: "esbuild",
    // Use modern target to avoid TDZ issues with older transpilation
    target: "es2020",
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
    environment: "jsdom",
    setupFiles: ["./src/tests/setup/setup-tests.ts"],
    include: ["src/tests/**/*.test.{ts,tsx}"],
    exclude: ["src/tests/e2e/**/*.test.ts", "node_modules/**", "dist/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "src/tests/",
        "**/*.d.ts",
        "**/*.config.*",
        "**/mockData",
        "dist/",
      ],
    },
  },
}));
