import { defineConfig, loadEnv, type Connect } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import { readFileSync } from "node:fs";
import { componentTagger } from "lovable-tagger";

// Route roots whose complete static import closure is required on first use
// offline. The manifest transform below derives that closure from the emitted
// chunks; a hand-maintained dependency-name list drifts whenever Rollup splits
// a shared module differently.
const criticalOfflineChunkPrefixes = [
  "AttendanceTracker",
  "GradeEntry",
  "MarkAttendance",
] as const;

const DEFAULT_DEV_API_PROXY_TARGET = 'http://127.0.0.1:3000';
// Allowlist only: http, 127.0.0.1 or localhost, optional port, optional trailing slash.
// A pattern (not `new URL`) keeps vite.config.ts inside the INV-SEC-047 grammar.
const DEV_API_PROXY_TARGET_PATTERN = /^http:\/\/(127\.0\.0\.1|localhost)(:[0-9]{1,5})?\/?$/;

// The e2e web server points /api at the backend it seeded (E2E_BACKEND_URL, via
// e2e/seed/web-env.ts). Same rule as the e2e seed: loopback http only.
function resolveDevApiProxyTarget(raw: string | undefined): string {
  if (!raw) return DEFAULT_DEV_API_PROXY_TARGET;
  const match = DEV_API_PROXY_TARGET_PATTERN.exec(raw);
  if (!match) {
    throw new Error('BRIGHTPATH_DEV_API_PROXY_TARGET must be an http loopback URL; refusing to start.');
  }
  return `http://${match[1]}${match[2] ?? ''}`;
}

const addSecurityHeaders: Connect.NextHandleFunction = (_req, res, next) => {
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), microphone=(), camera=()'
    );
  } catch (error) {
    console.error('[Security Headers Middleware] Error:', error);
  }
  next();
};

type WorkboxManifestEntry = { url: string; revision?: string | null };

function selectCriticalOfflineManifest<T extends WorkboxManifestEntry>(
  entries: T[],
  distRoot: string,
): T[] {
  const javascript = new Set(
    entries
      .map((entry) => entry.url.replace(/^\//, ''))
      .filter((url) => url.startsWith('assets/js/') && url.endsWith('.js')),
  );
  const queue: string[] = [];

  for (const prefix of criticalOfflineChunkPrefixes) {
    const roots = [...javascript].filter((url) =>
      path.posix.basename(url).startsWith(`${prefix}-`),
    );
    if (roots.length === 0) {
      throw new Error(`PWA build emitted no ${prefix}-*.js critical route chunk`);
    }
    queue.push(...roots);
  }

  const indexHtml = readFileSync(path.join(distRoot, 'index.html'), 'utf8');
  for (const match of indexHtml.matchAll(
    /\bsrc=["']\/?(assets\/js\/[^"']+\.js)["']/g,
  )) {
    queue.push(match[1]);
  }

  const selected = new Set<string>();
  while (queue.length > 0) {
    const url = queue.pop()!;
    if (selected.has(url)) continue;
    if (!javascript.has(url)) {
      throw new Error(`PWA critical chunk dependency is absent from the build: ${url}`);
    }
    selected.add(url);

    const source = readFileSync(path.join(distRoot, url), 'utf8');
    for (const match of source.matchAll(
      /(?:from|import)\s*["']\.\/([^"']+\.js)["']/g,
    )) {
      queue.push(path.posix.join(path.posix.dirname(url), match[1]));
    }
  }

  return entries.filter((entry) => {
    const url = entry.url.replace(/^\//, '');
    return !url.startsWith('assets/js/') || !url.endsWith('.js') || selected.has(url);
  });
}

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
  const devApiProxyTarget = resolveDevApiProxyTarget(env.BRIGHTPATH_DEV_API_PROXY_TARGET);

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
          target: devApiProxyTarget,
          changeOrigin: true,
          secure: false,
          // Backend serves under the /api/v1 global prefix — forward the path
          // intact (do NOT strip /api, or every dev call 404s as /v1/...).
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
        // Keep the install transaction to the shell plus the bounded critical
        // offline workflow closure. Other hashed routes remain cached on use.
        globPatterns: [
          '**/*.{html,png,svg,ico,woff,woff2}',
          'load-fonts.js',
          'assets/css/index-*.css',
          'assets/js/*.js',
        ],
        manifestTransforms: [
          async (entries) => ({
            manifest: selectCriticalOfflineManifest(entries, path.resolve(__dirname, 'dist')),
            warnings: [],
          }),
        ],
        runtimeCaching: [
          {
            // Same-origin root assets only (INV-SEC-047). workbox passes
            // `sameOrigin`, so a foreign /assets/ URL is never stored CacheFirst.
            urlPattern: ({ sameOrigin, url }) => sameOrigin && /^\/assets\/[^?#]*\.(?:css|js|png|svg|ico|woff2?)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'brightpath-static-assets',
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 800,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
        ],
        // Skip precaching the generated service worker itself
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/rest/, /^\/functions/],
      },
      manifest: {
        name: "BrightPath",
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




    // Security headers for local dev and production-build preview. Deployed
    // headers remain canonical in vercel.json and are checked separately.
    {
      name: 'security-headers',
      configureServer(server) {
        server.middlewares.use(addSecurityHeaders);
      },
      configurePreviewServer(server) {
        // Local browser verification serves the freshly generated dist tree.
        // Keep preview headers aligned with dev and the deployment contract.
        server.middlewares.use(addSecurityHeaders);
      },
      // CSP is owned exclusively by apps/portal/vercel.json in production.
      // Injecting a second CSP via <meta> caused the browser to apply the
      // intersection of two policies and made it impossible to tighten
      // script-src without simultaneously editing both files. Removed here
      // so vercel.json is the single source of truth (Q-11).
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
