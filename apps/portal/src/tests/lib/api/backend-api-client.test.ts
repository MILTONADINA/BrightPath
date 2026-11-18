/**
 * Tests for lib/api/backend-api-client.ts
 *
 * Tests the checkBackendHealth utility function and verifies the
 * backendApi axios instance is exported. The interceptors are
 * integration concerns tested separately; here we focus on the
 * exported interface and the health check helper.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const flushClientSessionData = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const webSession = vi.hoisted(() => ({
  csrf: null as string | null,
  status: vi.fn(async () => ({ userId: 'user-1' })),
  refresh: vi.fn(async () => ({ userId: 'user-1' })),
  logout: vi.fn(async () => undefined),
  listener: undefined as ((event: string) => void) | undefined,
}));

// Mock supabase to avoid real network calls
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));

vi.mock('@/lib/api/auth/web-session', () => ({
  currentCsrfToken: () => webSession.csrf,
  webSessionStatus: (...args: unknown[]) => webSession.status(...args),
  webSessionRefresh: (...args: unknown[]) => webSession.refresh(...args),
  webSessionLogout: (...args: unknown[]) => webSession.logout(...args),
  onWebSessionChange: (cb: (event: string) => void) => {
    webSession.listener = cb;
    return () => undefined;
  },
  WebSessionError: class WebSessionError extends Error {},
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
import { supabase } from '@/lib/auth/supabase-client';
import { prodConsole } from '@/lib/production-logger';
import '@/lib/auth/terminal-unauthorized-handler';

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

describe('api/backend-api-client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null }, error: null,
    } as never);
    vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
      data: { session: null }, error: null,
    } as never);
    sessionStorage.removeItem('impersonation_token');
    webSession.csrf = null;
    webSession.status.mockReset();
    webSession.status.mockResolvedValue({ userId: 'user-1' });
    webSession.refresh.mockReset();
    webSession.refresh.mockResolvedValue({ userId: 'user-1' });
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    webSession.listener?.('SIGNED_IN');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('backendApi', () => {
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

    const runRevokedRetry = (url: string) => {
      const terminalError: {
        response: { status: number };
        config?: Record<string, unknown>;
      } = { response: { status: 401 } };
      const adapter = vi.fn(async (requestConfig) => {
        terminalError.config = requestConfig;
        throw terminalError;
      });
      const rejected = (backendApi.interceptors.response as any).handlers.find(
        (handler: any) => handler && typeof handler.rejected === 'function',
      ).rejected;
      const originalRequest = {
        url,
        method: 'get',
        headers: { Authorization: 'Bearer revoked-token' },
        adapter,
      };

      return {
        adapter,
        terminalError,
        promise: rejected({
          response: { status: 401 },
          config: originalRequest,
        }),
      };
    };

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

    it('does not send a request when the BFF session status is an auth outage', async () => {
      const sessionError = new Error('session unavailable');
      webSession.status.mockRejectedValueOnce(sessionError);
      const adapter = vi.fn(async (config) => ({
        data: {}, status: 200, statusText: 'OK', headers: {}, config,
      }));

      await expect(backendApi.post('/session-error', {}, { adapter })).rejects.toBe(sessionError);

      expect(adapter).not.toHaveBeenCalled();
      expect(webSession.refresh).not.toHaveBeenCalled();
      expect(prodConsole.warn).toHaveBeenCalledWith('[BackendAPI] Failed to get session:', sessionError);
    });

    it('does not send a request when establishing the session is an auth outage', async () => {
      const refreshError = new Error('refresh unavailable');
      webSession.status.mockRejectedValueOnce(refreshError);
      const adapter = vi.fn(async (config) => ({
        data: {}, status: 200, statusText: 'OK', headers: {}, config,
      }));

      await expect(backendApi.post('/refresh-error', {}, { adapter })).rejects.toBe(refreshError);

      expect(adapter).not.toHaveBeenCalled();
      expect(prodConsole.warn).toHaveBeenCalledWith('[BackendAPI] Failed to get session:', refreshError);
    });

    it('preserves queued client data when a 401 refresh resolves an auth outage', async () => {
      const refreshError = new Error('auth network unavailable');
      webSession.refresh.mockRejectedValueOnce(refreshError);
      const adapter = vi.fn(async (config) => {
        throw { response: { status: 401 }, config };
      });

      await expect(backendApi.get('/auth-outage', { adapter })).rejects.toBe(refreshError);

      expect(adapter).toHaveBeenCalledOnce();
      expect(flushClientSessionData).not.toHaveBeenCalled();
      expect(webSession.logout).not.toHaveBeenCalled();
      expect(assign).not.toHaveBeenCalled();
      expect(prodConsole.error).toHaveBeenCalledWith(
        '[BackendAPI] Failed to refresh session:',
        refreshError,
      );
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

    it('does not send the impersonation credential', async () => {
      sessionStorage.setItem(
        'impersonation_token',
        'impersonation_123e4567-e89b-42d3-a456-426614174000',
      );
      const handlers = (backendApi.interceptors.request as any).handlers
        .filter((entry: any) => entry && typeof entry.fulfilled === 'function');
      let config: any = { headers: {} as Record<string, string>, url: '/students', method: 'get' };
      for (const handler of handlers) config = await handler.fulfilled(config);

      expect(config.headers['X-Impersonation-Token']).toBeUndefined();
      expect(config.headers.Authorization).toBeUndefined();
    });

    it('prevents network retry from replaying a non-idempotent POST', async () => {
      const requestHandlers = (backendApi.interceptors.request as any).handlers
        .filter((handler: any) => handler && typeof handler.fulfilled === 'function')
        .reverse();
      let config: any = { method: 'post', url: '/sms/send', headers: {} };
      for (const handler of requestHandlers) config = await handler.fulfilled(config);

      expect(config.__coldStartRetry).toBe(true);
      const adapter = vi.fn();
      const error = {
        code: 'ERR_NETWORK',
        message: 'Network Error',
        config: { ...config, adapter },
      };
      const rejected = (backendApi.interceptors.response as any).handlers.find(
        (handler: any) => handler && typeof handler.rejected === 'function',
      ).rejected;

      await expect(rejected(error)).rejects.toBe(error);
      expect(adapter).not.toHaveBeenCalled();
    });

    it('keeps idempotent GET requests eligible for the cold-start retry', async () => {
      const requestHandlers = (backendApi.interceptors.request as any).handlers
        .filter((handler: any) => handler && typeof handler.fulfilled === 'function')
        .reverse();
      let config: any = { method: 'get', url: '/students', headers: {} };
      for (const handler of requestHandlers) config = await handler.fulfilled(config);

      expect(config.__coldStartRetry).toBeUndefined();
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
      expect(webSession.refresh).toHaveBeenCalledTimes(1);
      const sent = adapter.mock.calls[0][0] as { headers: { Authorization?: string; get?: (n: string) => unknown } };
      const authorization = sent.headers.get?.('Authorization') ?? sent.headers.Authorization;
      expect(authorization).toBeFalsy();
      expect(response.data).toEqual([{ id: 's1' }]);
      expect(response.meta.total).toBe(1);
      expect(flushClientSessionData).not.toHaveBeenCalled();
      expect(webSession.logout).not.toHaveBeenCalled();
    });

    it('signs out locally and purges client data when the refreshed retry is also 401', async () => {
      const session = { access_token: 'fresh-token' };
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);

      const { adapter, terminalError, promise } = runRevokedRetry('/students');

      await expect(promise).rejects.toBe(terminalError);

      expect(adapter).toHaveBeenCalledOnce();
      expect(flushClientSessionData).toHaveBeenCalledOnce();
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledWith('/auth');
    });

    it('deduplicates cleanup across concurrent terminal 401 responses', async () => {
      const session = { access_token: 'fresh-token' };
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);

      const first = runRevokedRetry('/students');
      const second = runRevokedRetry('/invoices');
      const results = await Promise.allSettled([first.promise, second.promise]);

      expect(results[0]).toEqual({ status: 'rejected', reason: first.terminalError });
      expect(results[1]).toEqual({ status: 'rejected', reason: second.terminalError });
      expect(flushClientSessionData).toHaveBeenCalledOnce();
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledOnce();
    });

    it('preserves the terminal API error when purge or local sign-out reports an error', async () => {
      const session = { access_token: 'fresh-token' };
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      flushClientSessionData.mockRejectedValueOnce(new Error('purge failed'));
      webSession.logout.mockRejectedValueOnce(new Error('local sign-out failed'));
      const { terminalError, promise } = runRevokedRetry('/students');

      await expect(promise).rejects.toBe(terminalError);
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledWith('/auth');
    });

    it('resets terminal cleanup only after a later signed-in session', async () => {
      const session = { access_token: 'fresh-token' };
      vi.mocked(supabase.auth.refreshSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session },
        error: null,
      } as never);

      const first = runRevokedRetry('/students');
      await expect(first.promise).rejects.toBe(first.terminalError);
      webSession.listener?.('SIGNED_IN');
      flushClientSessionData.mockClear();
      webSession.logout.mockClear();
      assign.mockClear();

      const second = runRevokedRetry('/invoices');
      await expect(second.promise).rejects.toBe(second.terminalError);
      expect(flushClientSessionData).toHaveBeenCalledOnce();
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledOnce();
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

    it('redirects for the canonical backend error envelope', async () => {
      const err = {
        response: {
          status: 403,
          data: { error: { code: 'MFA_REQUIRED' } },
        },
        config: { headers: {} },
      };
      const adapter = vi.fn().mockRejectedValue(err);

      await expect(backendApi.get('/protected', { adapter })).rejects.toBe(err);

      expect(assign).toHaveBeenCalledWith('/security/mfa');
    });

    it('does not treat another canonical lifecycle code as MFA_REQUIRED', async () => {
      const err = {
        response: {
          status: 403,
          data: { error: { code: 'FORCE_PASSWORD_CHANGE' } },
        },
        config: { headers: {} },
      };
      const adapter = vi.fn().mockRejectedValue(err);

      await expect(backendApi.get('/protected', { adapter })).rejects.toBe(err);

      expect(assign).not.toHaveBeenCalled();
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

  describe('SubscriptionGuard 402 handling', () => {
    const originalLocation = window.location;
    let assign: ReturnType<typeof vi.fn>;
    const denial = {
      response: {
        status: 402,
        data: { success: false, error: { code: 'SUBSCRIPTION.INACTIVE', message: 'inactive' } },
      },
      config: { headers: {} },
    };
    const insufficientFunds = {
      response: {
        status: 402,
        data: { success: false, error: { code: 'PAYMENT.INSUFFICIENT_FUNDS', message: 'declined' } },
      },
      config: { headers: {} },
    };

    const setPath = (pathname: string) => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: { pathname, assign },
      });
    };

    beforeEach(() => {
      assign = vi.fn();
      setPath('/dashboard');
    });

    afterEach(() => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    });

    it('shows the billing state (not a generic error) on a 402 denial', async () => {
      const adapter = vi.fn().mockRejectedValue(denial);
      await expect(backendApi.get('/students', { adapter })).rejects.toBe(denial);
      expect(assign).toHaveBeenCalledWith('/subscription-required');
    });

    it.each(['/subscription-required', '/finance/subscription-billing', '/owner/billing'])(
      'does not redirect away from %s (loop guard)',
      async (path) => {
        setPath(path);
        const adapter = vi.fn().mockRejectedValue(denial);
        await expect(backendApi.get('/students', { adapter })).rejects.toBe(denial);
        expect(assign).not.toHaveBeenCalled();
      },
    );

    it('does NOT redirect for a 402 that is not the subscription denial (insufficient funds)', async () => {
      const adapter = vi.fn().mockRejectedValue(insufficientFunds);
      await expect(backendApi.post('/payments', {}, { adapter })).rejects.toBe(insufficientFunds);
      expect(assign).not.toHaveBeenCalled();
    });

    it('does NOT redirect for a 402 with no machine code', async () => {
      const bare = { response: { status: 402, data: {} }, config: { headers: {} } };
      const adapter = vi.fn().mockRejectedValue(bare);
      await expect(backendApi.get('/students', { adapter })).rejects.toBe(bare);
      expect(assign).not.toHaveBeenCalled();
    });

    it('does not redirect for other statuses', async () => {
      const err = { response: { status: 404, data: {} }, config: { headers: {} } };
      const adapter = vi.fn().mockRejectedValue(err);
      await expect(backendApi.get('/students', { adapter })).rejects.toBe(err);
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

    it('checks same-origin health with credentials omitted', async () => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://myproject.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'my-anon-key');

      mockFetch.mockResolvedValue({ ok: true });
      await checkBackendHealth();

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/v1/health',
        expect.objectContaining({
          method: 'GET',
          credentials: 'omit',
        }),
      );
      const init = mockFetch.mock.calls[0][1] as RequestInit;
      expect(JSON.stringify(init.headers ?? {})).not.toMatch(/apikey/i);

      vi.unstubAllEnvs();
    });
  });
});
