import { flushClientSessionData, webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * US-21.3 / feature 96 O-96-3: the invitation setup link (/accept -> /identity/accept) is a pre-principal ceremony on
 * a public route. A visitor who never held a session gets a terminal 401 from an app-level read (the tenant branding
 * config the theme provider asks for); that is not a revoked session, so the terminal handler must not hard-redirect
 * the invitee to /auth (fourth staging run: the invitee landed on "Welcome back" instead of "Set your password and
 * join"). A session that was signed in and is then revoked still redirects (backend-api-client.part-2.test.ts).
 *
 * This file never emits SIGNED_IN before its first case, so its module state is the signed-out visitor's.
 */
describe('terminal 401 for a visitor who never signed in (public invitation ceremony)', () => {
  const originalLocation = window.location;
  let assign: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    webSession.csrf = null;
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    assign = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { pathname: '/identity/accept', assign },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  /** A GET that already took its one refresh-and-retry and is answered 401 again (the terminal case). */
  const terminalRead = (url: string) => {
    const terminalError: { response: { status: number }; config?: Record<string, unknown> } = {
      response: { status: 401 },
    };
    const config = { url, method: 'get', headers: {}, _retry: true };
    terminalError.config = config;
    // axios keeps its interceptors in an untyped `handlers` array; the terminal handler is registered last.
    const handlers: unknown = Reflect.get(backendApi.interceptors.response, 'handlers');
    const rejectors = (Array.isArray(handlers) ? handlers : [])
      .map((handler: unknown) => (typeof handler === 'object' && handler !== null ? Reflect.get(handler, 'rejected') : null))
      .filter((rejected: unknown): rejected is (error: unknown) => Promise<unknown> => typeof rejected === 'function');
    const terminal = rejectors[rejectors.length - 1];
    if (!terminal) throw new Error('no terminal 401 handler is registered on backendApi');
    return { terminalError, promise: terminal(terminalError) };
  };

  it('keeps the invitee on the ceremony: no redirect to /auth, and the caller still sees the 401', async () => {
    const { terminalError, promise } = terminalRead('/organization/config/detailed');
    await expect(promise).rejects.toBe(terminalError);
    expect(assign).not.toHaveBeenCalled();
  });

  it('does not purge or sign out the anonymous invitee either (nothing to revoke)', async () => {
    const { terminalError, promise } = terminalRead('/organization/config/detailed');
    await expect(promise).rejects.toBe(terminalError);
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(webSession.logout).not.toHaveBeenCalled();
  });

  it('purges a principal whose session is revoked on the ceremony, without navigating off the unused link', async () => {
    webSession.listener?.('SIGNED_IN', { userId: 'principal-1' });
    const { terminalError, promise } = terminalRead('/students');
    await expect(promise).rejects.toBe(terminalError);
    expect(flushClientSessionData).toHaveBeenCalled();
    expect(webSession.logout).toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('still sends a principal who is revoked on a signed-in page to /auth', async () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { pathname: '/dashboard', assign },
    });
    webSession.listener?.('SIGNED_IN', { userId: 'principal-1' });
    const { terminalError, promise } = terminalRead('/students');
    await expect(promise).rejects.toBe(terminalError);
    expect(flushClientSessionData).toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('/auth');
  });
});
