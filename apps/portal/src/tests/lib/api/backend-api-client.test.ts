/**
 * Tests for lib/api/backend-api-client.ts
 *
 * Tests the checkBackendHealth utility function and verifies the
 * backendApi axios instance is exported. The interceptors are
 * integration concerns tested separately; here we focus on the
 * exported interface and the health check helper.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock supabase to avoid real network calls
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

// Mock config
vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    api: { timeout: 10000 },
  }),
}));

// Mock production-logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    warn: vi.fn(),
    error: vi.fn(),
    log: vi.fn(),
  },
}));

// Mock toast
vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}));

import { backendApi, checkBackendHealth } from '@/lib/api/backend-api-client';
import { supabase } from '@/integrations/supabase/client';

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

describe('api/backend-api-client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('backendApi', () => {
    it('is defined and is an axios instance with interceptors', () => {
      expect(backendApi).toBeDefined();
      expect(typeof backendApi.get).toBe('function');
      expect(typeof backendApi.post).toBe('function');
      expect(typeof backendApi.patch).toBe('function');
      expect(typeof backendApi.delete).toBe('function');
    });

    it('has a defaults.headers object', () => {
      expect(backendApi.defaults.headers).toBeDefined();
    });

    it('request interceptor adds a per-request X-Request-Id header', async () => {
      // Invoke the registered request interceptor directly.
      const handler = (backendApi.interceptors.request as any).handlers.find(
        (h: unknown) => h,
      );
      const config = { headers: {} as Record<string, unknown>, url: '/test' };
      const result = await handler.fulfilled(config);

      expect(result.headers['X-Request-Id']).toBeDefined();
      expect(typeof result.headers['X-Request-Id']).toBe('string');
      expect((result.headers['X-Request-Id'] as string).length).toBeGreaterThan(0);
    });

    it('does not overwrite an explicitly provided X-Request-Id', async () => {
      const handler = (backendApi.interceptors.request as any).handlers.find(
        (h: unknown) => h,
      );
      const config = {
        headers: { 'X-Request-Id': 'caller-supplied-id' } as Record<string, unknown>,
        url: '/test',
      };
      const result = await handler.fulfilled(config);

      expect(result.headers['X-Request-Id']).toBe('caller-supplied-id');
    });

    it('preserves envelope metadata when unwrapping response data', () => {
      const handler = (backendApi.interceptors.response as any).handlers.find(
        (h: any) => h && typeof h.fulfilled === 'function',
      );
      const result = handler.fulfilled({
        data: {
          success: true,
          data: [{ id: 's1' }],
          meta: { total: 101, page: 1, limit: 100, hasMore: true },
        },
      });

      expect(result.data).toEqual([{ id: 's1' }]);
      expect(result.meta).toEqual({
        total: 101,
        page: 1,
        limit: 100,
        hasMore: true,
      });
    });

    it('retries a refreshed 401 through backendApi so envelopes stay unwrapped', async () => {
      const session = { access_token: 'fresh-token' };
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      const adapter = vi.fn(async (requestConfig) => ({
        data: {
          success: true,
          data: [{ id: 's1' }],
          meta: { total: 1, page: 1, limit: 25, hasMore: false },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: requestConfig,
      }));
      const rejected = (backendApi.interceptors.response as any).handlers.find(
        (h: any) => h && typeof h.rejected === 'function',
      ).rejected;
      const originalRequest = {
        url: '/students',
        method: 'get',
        headers: { Authorization: 'Bearer expired-token' },
        adapter,
      };

      const response = await rejected({
        response: { status: 401 },
        config: originalRequest,
      });

      expect(adapter).toHaveBeenCalledOnce();
      expect(originalRequest.headers.Authorization).toBe('Bearer fresh-token');
      expect(response.data).toEqual([{ id: 's1' }]);
      expect(response.meta.total).toBe(1);
    });
  });

  // MfaPolicyGuard 403s every non-allowlisted route when the tenant requires
  // MFA and the caller has no verified factor. Without this branch the user
  // would just see failures everywhere with no way to understand or fix it.
  describe('MFA_REQUIRED handling', () => {
    const rejectionHandler = () =>
      (backendApi.interceptors.response as any).handlers.find(
        (h: any) => h && typeof h.rejected === 'function',
      ).rejected;

    const originalLocation = window.location;
    let assign: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      assign = vi.fn();
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: { pathname: '/dashboard', assign },
      });
    });

    afterEach(() => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    });

    it('redirects to the MFA setup page on 403 MFA_REQUIRED', async () => {
      const err = {
        response: { status: 403, data: { code: 'MFA_REQUIRED' } },
        config: {},
      };
      await expect(rejectionHandler()(err)).rejects.toBe(err);
      expect(assign).toHaveBeenCalledWith('/security/mfa');
    });

    it('also reads the code through the {success,data} envelope', async () => {
      const err = {
        response: { status: 403, data: { data: { code: 'MFA_REQUIRED' } } },
        config: {},
      };
      await expect(rejectionHandler()(err)).rejects.toBe(err);
      expect(assign).toHaveBeenCalledWith('/security/mfa');
    });

    it('does not redirect when already on the MFA page (no loop)', async () => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: { pathname: '/security/mfa', assign },
      });
      const err = {
        response: { status: 403, data: { code: 'MFA_REQUIRED' } },
        config: {},
      };
      await expect(rejectionHandler()(err)).rejects.toBe(err);
      expect(assign).not.toHaveBeenCalled();
    });

    it('leaves an ordinary 403 alone', async () => {
      const err = {
        response: { status: 403, data: { message: 'Insufficient permissions' } },
        config: {},
      };
      await expect(rejectionHandler()(err)).rejects.toBe(err);
      expect(assign).not.toHaveBeenCalled();
    });
  });

  describe('checkBackendHealth', () => {
    it('returns false when VITE env vars are not set', async () => {
      // In test env, VITE_ vars are not set
      const result = await checkBackendHealth();
      expect(result).toBe(false);
    });

    it('returns true when health check endpoint responds ok', async () => {
      // Simulate env vars being set
      const originalEnv = import.meta.env;
      vi.stubEnv('VITE_SUPABASE_URL', 'https://myproject.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon-key-123');

      mockFetch.mockResolvedValue({ ok: true });
      const result = await checkBackendHealth(3000);
      expect(result).toBe(true);

      vi.unstubAllEnvs();
    });

    it('returns false when health check endpoint responds not ok', async () => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://myproject.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon-key-123');

      mockFetch.mockResolvedValue({ ok: false });
      const result = await checkBackendHealth();
      expect(result).toBe(false);

      vi.unstubAllEnvs();
    });

    it('returns false when fetch throws (network error)', async () => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://myproject.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon-key-123');

      mockFetch.mockRejectedValue(new Error('Network error'));
      const result = await checkBackendHealth();
      expect(result).toBe(false);

      vi.unstubAllEnvs();
    });

    it('passes apikey header to health check', async () => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://myproject.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'my-anon-key');

      mockFetch.mockResolvedValue({ ok: true });
      await checkBackendHealth();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://myproject.supabase.co/auth/v1/health',
        expect.objectContaining({
          method: 'HEAD',
          headers: { apikey: 'my-anon-key' },
        })
      );

      vi.unstubAllEnvs();
    });
  });
});
