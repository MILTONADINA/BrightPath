import { flushClientSessionData,webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import { supabase } from '@/lib/auth/supabase-client';
import '@/lib/auth/terminal-unauthorized-handler';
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


    it('redirects to the BFF MFA ceremony on 403 MFA_REQUIRED', async () => {
      const err = {
        response: { status: 403, data: { code: 'MFA_REQUIRED' } },
        config: {},
      };
      await expect(rejectionHandler()(err)).rejects.toBe(err);
      expect(assign).toHaveBeenCalledWith('/auth/mfa');
    });

    it('also reads the code through the {success,data} envelope', async () => {
      const err = {
        response: { status: 403, data: { data: { code: 'MFA_REQUIRED' } } },
        config: {},
      };
      await expect(rejectionHandler()(err)).rejects.toBe(err);
      expect(assign).toHaveBeenCalledWith('/auth/mfa');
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

      expect(assign).toHaveBeenCalledWith('/auth/mfa');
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
        value: { pathname: '/auth/mfa', assign },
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
});

});
