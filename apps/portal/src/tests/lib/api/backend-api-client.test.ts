import { flushClientSessionData,webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import { supabase } from '@/lib/auth/supabase-client';
import '@/lib/auth/terminal-unauthorized-handler';
import { prodConsole } from '@/lib/production-logger';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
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
});

});
