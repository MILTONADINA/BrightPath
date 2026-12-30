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
    webSession.principal = null;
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
  // CTO review: a principal revoked while a public route is displayed is a
  // revocation, not the anonymous answer (feature 42 FR-018; UX_SPEC
  // "Unauthorized/revoked"). The refresh fence clears the live principal
  // before the terminal 401 arrives, so the tab must remember it held one.
  const revokeSignedInPrincipal = () => {
    webSession.listener?.('SIGNED_IN', { userId: 'user-1' });
    webSession.listener?.('SIGNED_OUT', null);
    webSession.refresh.mockResolvedValue(null as never);
  };

  it.each(['/', '/help', '/privacy', '/forbidden'])(
    'a signed-in principal revoked on public %s is purged, signed out and sent to /auth',
    async (pathname) => {
      at(pathname);
      revokeSignedInPrincipal();

      const rejection = await backendApi.get('/students', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);

      expect((rejection as Unauthorized).response.status).toBe(401);
      expect(flushClientSessionData).toHaveBeenCalledOnce();
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).toHaveBeenCalledExactlyOnceWith('/auth');
    },
  );

  it.each(['/reset-password', '/auth/setup', '/accept-invitation/abc'])(
    'a signed-in principal revoked on link route %s is purged but keeps the unused link page',
    async (pathname) => {
      at(pathname);
      revokeSignedInPrincipal();

      await backendApi.get('/students', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);

      expect(flushClientSessionData).toHaveBeenCalledOnce();
      expect(webSession.logout).toHaveBeenCalledOnce();
      expect(assign).not.toHaveBeenCalled();
    },
  );

  it('a principal still present when the 401 survives its refresh on a public route is purged', async () => {
    at('/help');
    webSession.principal = { userId: 'user-1' };
    webSession.refresh.mockResolvedValue({ userId: 'user-1' });

    await backendApi.get('/students', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);

    expect(flushClientSessionData).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/auth');
  });

  it('after a purge kept the link page, a later protected-route 401 still leaves for /auth', async () => {
    at('/reset-password');
    revokeSignedInPrincipal();
    await backendApi.get('/students', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);
    expect(assign).not.toHaveBeenCalled();

    at('/dashboard');
    await backendApi.get('/students', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);

    expect(flushClientSessionData).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledExactlyOnceWith('/auth');
  });

  it('after a revoked principal is purged, an anonymous 401 on /reset-password is ignored again', async () => {
    at('/help');
    revokeSignedInPrincipal();
    await backendApi.get('/students', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);
    // A later sign-in elsewhere re-arms the handler without a principal on this tab.
    webSession.listener?.('SIGNED_IN');
    vi.clearAllMocks();

    at('/reset-password');
    await backendApi.get('/organization/config/detailed', { adapter: unauthorizedAdapter() }).catch((e: unknown) => e);

    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});
