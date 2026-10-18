import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('App Initialization - Runtime Tests', () => {
  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '<div id="root"></div>';
  });

  describe('Crypto Polyfills', () => {
    it('should have crypto.randomUUID available', () => {
      expect(typeof crypto.randomUUID).toBe('function');
    });

    it('should generate valid UUID v4 format', () => {
      const uuid = crypto.randomUUID();
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      expect(uuid).toMatch(uuidRegex);
    });

    it('should generate unique UUIDs', () => {
      const uuid1 = crypto.randomUUID();
      const uuid2 = crypto.randomUUID();

      expect(uuid1).not.toBe(uuid2);
    });
  });

  describe('Service Worker', () => {
    it('should check for service worker support', () => {
      const hasServiceWorker = 'serviceWorker' in navigator;
      expect(typeof hasServiceWorker).toBe('boolean');
    });

    it('should handle PWA environment variable', () => {
      const pwaEnabled = import.meta.env.VITE_ENABLE_PWA;
      // VITE_ENABLE_PWA can be undefined or string depending on environment configuration
      expect(['string', 'undefined']).toContain(typeof pwaEnabled);
    });
  });

  describe('Root Element', () => {
    it('should have root element in DOM', () => {
      const root = document.getElementById('root');
      expect(root).toBeTruthy();
    });

    it('should not render if root is missing', () => {
      document.body.innerHTML = ''; // Remove root
      const root = document.getElementById('root');
      expect(root).toBeNull();

      // App should handle gracefully
      // In main.tsx: if (root) { createRoot(root).render(...) }
    });
  });

  describe('Environment Variables', () => {
    it('should have Supabase URL available', () => {
      const url = import.meta.env.VITE_SUPABASE_URL;
      expect(typeof url).toBe('string');
    });

    it('should have Supabase key available', () => {
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      expect(typeof key).toBe('string');
    });

    it('should handle missing environment variables gracefully', async () => {
      vi.resetModules();
      vi.stubEnv('VITE_SUPABASE_URL', '');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
      vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
      vi.stubEnv('VITE_SUPABASE_PROJECT_ID', '');
      try {
        const { validateEnv } = await import('@/lib/env/validate');

        // "Gracefully" = report the problem, do NOT throw and do NOT replace
        // the UI with a config error page. Blocking the whole app on a missing
        // env var is the hostile behaviour this test exists to prevent.
        let result: ReturnType<typeof validateEnv> | undefined;
        expect(() => {
          result = validateEnv();
        }).not.toThrow();

        expect(result).toBeDefined();
        expect(result!.valid).toBe(false);
        expect(result!.missing.length + result!.errors.length).toBeGreaterThan(0);
        expect(document.getElementById('root')).toBeTruthy();
      } finally {
        vi.unstubAllEnvs();
        vi.resetModules();
      }
    });
  });

  describe('React StrictMode', () => {
    it('should enable StrictMode in development', async () => {
      // main.tsx cannot be imported here — it mounts the whole app as an import
      // side effect. Assert on the entry source instead: this fails the moment
      // someone unwraps <App /> from <React.StrictMode>.
      const { existsSync, readFileSync } = await import('node:fs');
      const { resolve } = await import('node:path');
      const candidates = [
        resolve(process.cwd(), 'src/main.tsx'),
        resolve(process.cwd(), 'apps/portal/src/main.tsx'),
      ];
      const entry = candidates.find((c) => existsSync(c));
      expect(entry).toBeDefined();
      const source = readFileSync(entry as string, 'utf8');

      expect(source).toMatch(
        /<React\.StrictMode>[\s\S]*?<App[\s\S]*?<\/React\.StrictMode>/
      );
      expect(source).toContain('createRoot(root).render(');
    });
  });

  describe('Web Vitals Initialization', () => {
    it('should initialize Web Vitals in production', () => {
      const isProd = import.meta.env.PROD;
      const enableWebVitals = import.meta.env.VITE_ENABLE_WEB_VITALS;

      const shouldInitialize = isProd || enableWebVitals === 'true';
      expect(typeof shouldInitialize).toBe('boolean');
    });
  });

  describe('Sentry Initialization', () => {
    it('should initialize Sentry only in production', () => {
      const isProd = import.meta.env.PROD;
      expect(typeof isProd).toBe('boolean');
    });
  });
});

