import { mockFetch,webSession } from './backend-api-client.fixtures';
import { backendApi,checkBackendHealth } from '@/lib/api/backend-api-client';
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

    it('keeps the screen when a read-only school is refused a write', async () => {
      const refused = {
        response: {
          status: 402,
          data: { success: false, error: { code: 'SUBSCRIPTION.INACTIVE', message: 'read-only' } },
        },
        config: { headers: {}, method: 'post' },
      };
      const adapter = vi.fn().mockRejectedValue(refused);
      await expect(backendApi.post('/students', {}, { adapter })).rejects.toBe(refused);
      expect(assign).not.toHaveBeenCalled();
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

      mockFetch.mockResolvedValue(new Response(null, { status: 200 }));
      const result = await checkBackendHealth(3000);
      expect(result).toBe(true);

      vi.unstubAllEnvs();
    });

    it('returns false when health check endpoint responds not ok', async () => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://myproject.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon-key-123');

      mockFetch.mockResolvedValue(new Response(null, { status: 503 }));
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

      mockFetch.mockResolvedValue(new Response(null, { status: 200 }));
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
