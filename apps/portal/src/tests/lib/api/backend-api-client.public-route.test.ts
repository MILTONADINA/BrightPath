/**
 * Gate [32] finding B2 (feature-05 FR-003 / US-05.3; BP-BLUEPRINT-0147-R01-AC-001).
 *
 * The terminal-401 handler treated the anonymous answer on a public route as a
 * revoked session: an unused recovery link on /reset-password was purged,
 * signed out and sent to /auth. A public route must keep its page, while a
 * 401 inside the signed-in tree still ends the session view exactly as before.
 * Requests go through the real backendApi interceptor chain; only the network
 * adapter and the BFF session functions are replaced.
 */
import { flushClientSessionData, webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import '@/lib/auth/terminal-unauthorized-handler';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';

type Unauthorized = { response: { status: number }; config: InternalAxiosRequestConfig };

function unauthorizedAdapter() {
  return vi.fn(async (config: InternalAxiosRequestConfig): Promise<never> => {
    const error: Unauthorized = { response: { status: 401 }, config };
    throw error;
  });
}

describe('terminal 401 handling by route', () => {
  const originalLocation = window.location;
  let assign: ReturnType<typeof vi.fn>;

  const at = (pathname: string) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { pathname, assign },
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    assign = vi.fn();
    webSession.csrf = null;
    webSession.status.mockReset();
    webSession.status.mockResolvedValue({ userId: 'user-1' });
    webSession.refresh.mockReset();
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    // Re-arms the handler after an earlier case ran its one-shot cleanup.
    webSession.listener?.('SIGNED_IN');
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it.each([
    '/reset-password',
    '/auth/recovery',
    '/auth/setup',
    '/auth',
    '/accept-invitation/abc',
    '/verify-certificate/0123abcd',
    '/help',
  ])('an anonymous 401 on public %s neither purges, signs out nor redirects', async (pathname) => {
    at(pathname);
    webSession.refresh.mockResolvedValue(null as never);
    const adapter = unauthorizedAdapter();

    const rejection = await backendApi.get('/organization/config/detailed', { adapter }).catch((e: unknown) => e);

    expect((rejection as Unauthorized).response.status).toBe(401);
    expect(adapter).toHaveBeenCalledOnce();
    expect(webSession.refresh).toHaveBeenCalledOnce();
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('a 401 that survives a refresh on /reset-password still keeps the recovery page', async () => {
    at('/reset-password');
    webSession.refresh.mockResolvedValue({ userId: 'user-1' });
    const adapter = unauthorizedAdapter();

    const rejection = await backendApi.get('/organization/config/detailed', { adapter }).catch((e: unknown) => e);

    expect((rejection as Unauthorized).response.status).toBe(401);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it.each(['/dashboard', '/admin/dashboard', '/onboarding/school-admin', '/auth/mfa'])(
    'a terminal 401 inside the signed-in tree (%s) still purges, signs out and redirects to /auth',
    async (pathname) => {
      at(pathname);
      webSession.refresh.mockResolvedValue({ userId: 'user-1' });
      const adapter = unauthorizedAdapter();

      const rejection = await backendApi.get('/students', { adapter }).catch((e: unknown) => e);

      expect((rejection as Unauthorized).response.status).toBe(401);
      expect(flushClientSessionData).toHaveBeenCalledOnce();
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledWith('/auth');
    },
  );

  it('a 401 whose refresh finds no session inside the signed-in tree still ends the session view', async () => {
    at('/dashboard');
    webSession.refresh.mockResolvedValue(null as never);
    const adapter = unauthorizedAdapter();

    const rejection = await backendApi.get('/students', { adapter }).catch((e: unknown) => e);

    expect((rejection as Unauthorized).response.status).toBe(401);
    expect(flushClientSessionData).toHaveBeenCalledOnce();
    expect(webSession.logout).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/auth');
  });
});
