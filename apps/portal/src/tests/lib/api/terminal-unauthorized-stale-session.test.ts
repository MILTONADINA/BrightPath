import { flushClientSessionData, webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Feature 21 FR-019 / feature 96 O-96-3 with feature 42 FR-018: a terminal 401 that belongs to a session this tab
 * has since replaced must not end the replacement. Staging run 5 (run-172128) recorded the order this file
 * reproduces: the invitee accepts, the accept page signs in again (the pre-tenant session is refused once the tenant
 * is bound), a read sent on the pre-tenant session comes back 401, its refresh is refused, and the revoked-session
 * cleanup then called POST /auth/web-session/logout, which ended the freshly bound session (logout 204).
 *
 * A request is stamped with the sign-in generation (BffSessionClient.signInGeneration, bumped when a sign-in STARTS)
 * at its first send. The cleanup runs only for an answer of the current generation, and is abandoned when a sign-in
 * starts while it is still flushing. The other guarantees are re-asserted here: an anonymous visitor on a public
 * route is ignored; a session revoked on a public route is still purged; a current-session 401 still purges and
 * leaves a protected page for /auth.
 */
describe('terminal 401 from a replaced session (invitation rebind race)', () => {
  const originalLocation = window.location;
  let assign: ReturnType<typeof vi.fn>;

  const at = (pathname: string) =>
    Object.defineProperty(window, 'location', { configurable: true, value: { pathname, assign } });

  /** The last-registered interceptor of one kind (the terminal handler module registers last). */
  const lastHandler = (manager: unknown, kind: 'fulfilled' | 'rejected') => {
    // axios keeps interceptors in an untyped `handlers` array; the terminal handler module registers last.
    const handlers: unknown = Reflect.get(manager as object, 'handlers');
    return (Array.isArray(handlers) ? handlers : [])
      .map((handler: unknown) => (typeof handler === 'object' && handler !== null ? Reflect.get(handler, kind) : null))
      .filter((fn: unknown): fn is (value: unknown) => unknown => typeof fn === 'function')
      .slice(-1)[0];
  };

  /** Sends a GET through the handler's request stamp, as the transport does before the first send. */
  const send = async (url: string) => {
    const stamp = lastHandler(backendApi.interceptors.request, 'fulfilled');
    if (!stamp) throw new Error('no request interceptor is registered on backendApi');
    const config: Record<string, unknown> = { url, method: 'get', headers: {} };
    await stamp(config);
    return config;
  };

  /** The same request answered 401 again after its one refresh-and-retry (the terminal case). */
  const terminal = (config: Record<string, unknown>) => {
    config._retry = true;
    const error = { response: { status: 401 }, config };
    const handler = lastHandler(backendApi.interceptors.response, 'rejected');
    if (!handler) throw new Error('no terminal 401 handler is registered on backendApi');
    return { error, promise: handler(error) };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    webSession.csrf = null;
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    flushClientSessionData.mockReset();
    flushClientSessionData.mockResolvedValue(undefined);
    assign = vi.fn();
    at('/dashboard');
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it('ignores a truly anonymous visitor on a public route (runs first: this module has seen no principal yet)', async () => {
    at('/identity/accept');
    const { error, promise } = terminal(await send('/organization/config/detailed'));
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('keeps the generation of the first send when the request is replayed after a refresh', async () => {
    webSession.signIns = 1;
    const config = await send('/students');
    webSession.signIns = 2;
    const stamp = lastHandler(backendApi.interceptors.request, 'fulfilled');
    await stamp?.(config);
    expect(config._signInGeneration).toBe(1);
  });

  it('the race: a 401 for a request sent before the rebind sign-in started neither purges nor signs out the new session', async () => {
    at('/identity/accept');
    webSession.signIns = 1;
    webSession.listener?.('SIGNED_IN', { userId: 'invitee-1' });
    const preTenantRead = await send('/auth/roles');
    webSession.signIns = 2; // the accept page starts the rebind sign-in
    const { error, promise } = terminal(preTenantRead);
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('abandons a cleanup when a sign-in starts while it is flushing: no logout ends the new session', async () => {
    webSession.signIns = 3;
    webSession.listener?.('SIGNED_IN', { userId: 'invitee-1' });
    const read = await send('/users/me/profile');
    flushClientSessionData.mockImplementationOnce(async () => {
      webSession.signIns = 4; // the rebind sign-in starts before the cleanup reaches logout
    });
    const { error, promise } = terminal(read);
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('a 401 for a request of the CURRENT session still purges, signs out and leaves a protected page for /auth', async () => {
    webSession.signIns = 5;
    webSession.listener?.('SIGNED_IN', { userId: 'teacher-1' });
    const { error, promise } = terminal(await send('/students'));
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/auth');
  });

  it('a session revoked on a public route is still purged on that route, without leaving the unused link', async () => {
    webSession.signIns = 6;
    webSession.listener?.('SIGNED_IN', { userId: 'teacher-1' });
    at('/identity/accept');
    const { error, promise } = terminal(await send('/organization/config/detailed'));
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });
});
