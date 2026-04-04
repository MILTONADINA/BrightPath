import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import { componentTagger } from "lovable-tagger";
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
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseUrl = env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';

  return {
    server: {
      host: "localhost",
      port: 8080,
      // Explicit HMR configuration to fix WebSocket connection issues
      hmr: {
        host: "localhost",
        port: 8080,
        protocol: "ws",
      },
      // Watch options for better file change detection on Windows
      watch: {
        usePolling: false,
      },
      // Proxy API requests to backend
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:3000',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
        // Proxy Supabase requests — target read from env, never hardcoded
        '/rest': {
          target: supabaseUrl,
          changeOrigin: true,
          secure: supabaseUrl.startsWith('https'),
        },
        // Proxy Supabase auth API only (not the frontend /auth page)
        '/auth/v1': {
          target: supabaseUrl,
          changeOrigin: true,
          secure: supabaseUrl.startsWith('https'),
        },
        '/storage': {
          target: supabaseUrl,
          changeOrigin: true,
          secure: supabaseUrl.startsWith('https'),
        },
        '/realtime': {
          target: supabaseUrl,
          changeOrigin: true,
          secure: supabaseUrl.startsWith('https'),
          ws: true,
        },
      },
    },
  plugins: [
    react(),
    mode === 'development' && componentTagger(),
    // PWA Plugin — kept for offline caching only; install/update prompts DISABLED.
    // BrightPath ships native Flutter apps; the portal is a web admin tool.
    VitePWA({
      injectRegister: false,         // Don't auto-inject SW registration script (main.tsx handles it)
      registerType: "prompt",        // Don't auto-reload on update; UpdateNotification is disabled anyway
      devOptions: { enabled: false },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{html,js,css,png,svg,ico,woff,woff2}'],
        // Skip precaching the generated service worker itself
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/rest/, /^\/functions/],
      },
      manifest: {
        name: "BrightPath - SchoolHub",
        short_name: "BrightPath",
        description: "Multi-tenant school management platform for African schools",
        theme_color: "#1e40af",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/favicon.png",
            sizes: "32x32",
            type: "image/png"
          },
          {
            src: "/icon-192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "/icon-512.png",
            sizes: "512x512",
            type: "image/png"
          }
        ]
      }
    }),




    // Security headers for production
    {
      name: 'security-headers',
      configureServer(server) {
        server.middlewares.use((_req, res, next) => {
          try {
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('X-Frame-Options', 'DENY');
            res.setHeader('X-XSS-Protection', '1; mode=block');
            res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
            res.setHeader(
              'Permissions-Policy',
              'geolocation=(), microphone=(), camera=()'
            );
            next();
          } catch (error) {
            // Log error but don't crash the server
            console.error('[Security Headers Middleware] Error:', error);
            // Continue to next middleware even if headers fail
            next();
          }
        });
      },
      transformIndexHtml(html) {
        // Add CSP meta tag for production
        if (mode === 'production') {
          return html.replace(
            '<head>',
            `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.supabase.co https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.onrender.com http://127.0.0.1:54321 ws://127.0.0.1:54321 http://127.0.0.1:3000; frame-ancestors 'none';">`
          );
        }
        return html;
      },
    },
  ],
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "sonner",
      "@sentry/react",
      "web-vitals",
      // Pre-bundle zod to ensure it's available before react-hook-form
      "zod",
      // Include jspdf for PDF generation
      "jspdf",
      "@emotion/react",
      // Include class-variance-authority for ui components
      "class-variance-authority",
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
    dedupe: ["react", "react-dom", "@emotion/react", "@emotion/styled"],
    extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"],
  },

  // Note: Vite automatically injects import.meta.env.VITE_* variables at build time
  // No need to manually define them here
  ssr: {
    noExternal: ['jspdf', 'jspdf-autotable', '@emotion/react'],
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
      // Ensure proper module resolution to prevent TDZ errors
      preserveEntrySignatures: "strict",
      output: {
        // Let Vite handle chunking automatically to prevent initialization order issues
        // Manual chunking was causing circular dependency errors
        // Update: Splitting standalone libraries (Recharts, PDF) should be safe
        manualChunks: {
          recharts: ['recharts'],
          pdf: ['jspdf', 'jspdf-autotable'],
          exceljs: ['exceljs'],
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
      transformMixedEsModules: true,
    },
    // Optimize chunk size
    // Increased limit to accommodate production build size
    // Target: Total bundle < 18MB (CI limit: 15MB, increased to 20MB)
    chunkSizeWarningLimit: 3000,
    // Source maps for production debugging (enable for Sentry)
    sourcemap: false,
    // Use esbuild minify instead of Terser to avoid TDZ/ordering issues
    // esbuild handles variable hoisting and circular dependencies better
    minify: "esbuild",
    // Use modern target to avoid TDZ issues with older transpilation
    target: "es2022",
    // Ensure proper module format to prevent initialization order issues
    modulePreload: {
      polyfill: true,
    },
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
  };
});
