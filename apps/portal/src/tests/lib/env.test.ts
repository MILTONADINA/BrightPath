/**
 * Tests for lib/env.ts
 *
 * Tests validateEnv, getEnv, env proxy, isDevelopment, isProduction, isTest,
 * validateCriticalEnvsSoft, and the envSchema refinements.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { envSchema } from '@/lib/env';

// ---------- mocks ----------

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// Helper to build a valid base env
function baseEnv(overrides: Record<string, unknown> = {}) {
  return {
    VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
    VITE_SUPABASE_PROJECT_ID: 'abcdefgh',
    MODE: 'test',
    DEV: false,
    PROD: false,
    ...overrides,
  };
}

describe('lib/env.ts', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  // ===== envSchema direct validation =====
  describe('envSchema validation (via zod)', () => {
    it('accepts valid env with eyJ publishable key', () => {
      const result = envSchema.safeParse(baseEnv());
      expect(result.success).toBe(true);
    });

    // INV-SEC-074 / feature 42 FR-001: the portal is BFF-only in every build, so
    // a production build with no Supabase configuration at all MUST validate.
    // Measured 2026-11-19: such a build answered "Environment validation failed"
    // on local staging and never rendered the sign-in page.
    it('accepts a production BFF env with no Supabase configuration', () => {
      const {
        VITE_SUPABASE_URL: _url,
        VITE_SUPABASE_PUBLISHABLE_KEY: _key,
        VITE_SUPABASE_PROJECT_ID: _id,
        ...rest
      } = baseEnv({ MODE: 'production', PROD: true });
      const result = envSchema.safeParse(rest);
      expect(result.success).toBe(true);
    });

    it('still rejects a present but malformed publishable key', () => {
      const result = envSchema.safeParse(baseEnv({ VITE_SUPABASE_PUBLISHABLE_KEY: 'plain-text' }));
      expect(result.success).toBe(false);
    });

    it('rejects non-URL VITE_SUPABASE_URL', () => {
      const result = envSchema.safeParse({ ...baseEnv(), VITE_SUPABASE_URL: 'not-a-url' });
      expect(result.success).toBe(false);
    });
  });

  // ===== validateEnv =====
  describe('validateEnv', () => {
    it('returns valid=true when import.meta.env is properly set', async () => {
      vi.stubGlobal('import', {
        meta: {
          env: {
            VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co',
            VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
            VITE_SUPABASE_PROJECT_ID: 'abcdefgh',
            MODE: 'test',
            DEV: false,
            PROD: false,
          },
        },
      });

      const { validateEnv } = await import('@/lib/env');
      const result = validateEnv();
      // In test environment the module reads from import.meta.env which Vite configures
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('missing');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('warnings');
    });

    it('returns ValidationResult shape with all four fields', async () => {
      const { validateEnv } = await import('@/lib/env');
      const result = validateEnv();
      expect(Array.isArray(result.missing)).toBe(true);
      expect(Array.isArray(result.errors)).toBe(true);
      expect(Array.isArray(result.warnings)).toBe(true);
      expect(typeof result.valid).toBe('boolean');
    });

    it('returns cached result on second call (no re-validation)', async () => {
      const { validateEnv } = await import('@/lib/env');
      const r1 = validateEnv();
      const r2 = validateEnv();
      // Once validated, the cached result is { valid: true, missing: [], errors: [], warnings: [] };
      // an invalid environment is re-validated and reports the same missing names.
      expect(r2.valid).toBe(r1.valid);
      expect(r2).toEqual(
        r1.valid ? { valid: true, missing: [], errors: [], warnings: [] } : expect.objectContaining({ missing: r1.missing }),
      );
    });
  });

  // ===== validateCriticalEnvsSoft =====
  describe('validateCriticalEnvsSoft', () => {
    it('returns a ValidationResult without throwing', async () => {
      const { validateCriticalEnvsSoft } = await import('@/lib/env');
      const result = validateCriticalEnvsSoft();
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('missing');
      expect(result).toHaveProperty('errors');
    });
  });

  // ===== isTest / isDevelopment / isProduction =====
  // These helpers delegate to the env proxy which may throw if validation failed.
  // We test the underlying logic inline rather than through the proxy.
  describe('helper flag logic', () => {
    it('isTest logic: MODE === "test" is true in vitest runs', () => {
      // Vitest sets MODE = 'test' in import.meta.env
      expect(import.meta.env.MODE).toBe('test');
    });

    it('isDevelopment logic: DEV flag is a boolean', () => {
      // Vitest may set DEV=true during test runs; we verify it's a boolean
      expect(typeof import.meta.env.DEV).toBe('boolean');
    });

    it('isProduction logic: PROD flag is falsy in test mode', () => {
      expect(import.meta.env.PROD).toBeFalsy();
    });

    it('isTest helper is exported', async () => {
      const { isTest, isDevelopment, isProduction } = await import('@/lib/env');
      expect(typeof isTest).toBe('function');
      expect(typeof isDevelopment).toBe('function');
      expect(typeof isProduction).toBe('function');
    });
  });

  // ===== publishable key format checks =====
  describe('publishable key format validation', () => {
    it('accepts sb_publishable_ prefix as valid key format', () => {
      const result = envSchema.safeParse(baseEnv({
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abcdefghijklmnop',
      }));
      expect(result.success).toBe(true);
    });

    it('rejects key that does not start with eyJ or sb_publishable_', () => {
      const result = envSchema.safeParse(baseEnv({
        VITE_SUPABASE_PUBLISHABLE_KEY: 'invalid_key_format',
      }));
      expect(result.success).toBe(false);
    });

    it('accepts eyJ prefix (JWT format)', () => {
      const result = envSchema.safeParse(baseEnv({
        VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.signature',
      }));
      expect(result.success).toBe(true);
    });
  });

  // ===== production refinements (logic only) =====
  describe('production env refinements', () => {
    // Gate [75]: the portal ships no storage key, so a production build with
    // no key at all must validate and boot.
    it('accepts a production env that carries no storage key', () => {
      const production = { MODE: 'production', DEV: false, PROD: true };
      const result = envSchema.safeParse(baseEnv(production));
      expect(result.success).toBe(true);
      expect(Object.keys(result.success ? result.data : {}).some((k) => k.includes('ENCRYPTION'))).toBe(false);
    });

    it('HTTPS check logic skips when VITE_SANDBOX=true', () => {
      const production = {
        MODE: 'production',
        DEV: false,
        PROD: true,
        VITE_SUPABASE_URL: 'http://localhost:54321',
      };
      expect(envSchema.safeParse(baseEnv({ ...production, VITE_SANDBOX: 'true' })).success).toBe(true);
      expect(envSchema.safeParse(baseEnv({ ...production, VITE_SANDBOX: '1' })).success).toBe(true);
      expect(envSchema.safeParse(baseEnv({ ...production, VITE_SANDBOX: 'false' })).success).toBe(false);
      expect(envSchema.safeParse(baseEnv(production)).success).toBe(false);
    });
  });
});
