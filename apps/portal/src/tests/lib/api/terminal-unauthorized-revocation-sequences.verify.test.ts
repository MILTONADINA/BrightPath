import { flushClientSessionData, webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Independent verification (b16) of 3d35abc682: the terminal 401 handler ignores an answer stamped with an OLDER
 * sign-in generation, and abandons a purge when a sign-in starts during it. Feature 42 FR-018: a revoked session must
 * still be purged. At verification the generation advanced when a sign-in STARTED, including attempts that failed.
 * Fix (CTO, 2026-11-27): it now counts only sign-ins that replaced the session, and the handler waits for a sign-in
 * in flight before it decides. In this file `webSession.signIns` is that count; a failed attempt leaves it alone.
 *
 * Titles starting "BROKEN (characterization)" pin today's behaviour where the verifier judges it wrong.
 */
describe('verify: terminal 401 sequences around a sign-in', () => {
  const originalLocation = window.location;
  let assign: ReturnType<typeof vi.fn>;
  const at = (pathname: string) =>
    Object.defineProperty(window, 'location', { configurable: true, value: { pathname, assign } });

  const lastHandler = (manager: unknown, kind: 'fulfilled' | 'rejected') => {
    const handlers: unknown = Reflect.get(manager as object, 'handlers');
    return (Array.isArray(handlers) ? handlers : [])
      .map((handler: unknown) => (typeof handler === 'object' && handler !== null ? Reflect.get(handler, kind) : null))
      .filter((fn: unknown): fn is (value: unknown) => unknown => typeof fn === 'function')
      .slice(-1)[0];
  };
  const send = async (url: string) => {
    const stamp = lastHandler(backendApi.interceptors.request, 'fulfilled');
    if (!stamp) throw new Error('no request interceptor is registered on backendApi');
    const config: Record<string, unknown> = { url, method: 'get', headers: {} };
    await stamp(config);
    return config;
  };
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
    webSession.principal = null;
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

  it('fixed (was BROKEN): a FAILED sign-in attempt after revocation does not make the revoked answer stale; it is purged at once', async () => {
    webSession.signIns = 1;
    webSession.principal = { userId: 'teacher-1' };
    webSession.listener?.('SIGNED_IN', { userId: 'teacher-1' });
    const read = await send('/students'); // sent on the session that is then revoked
    // A sign-in attempt starts (step-up with a wrong password) and fails: it replaced nothing, signIns stays 1.
    const { error, promise } = terminal(read);
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/auth');
  });

  it('holds: after a real sign-in, a request of that session answered 401 purges, signs out and redirects again', async () => {
    webSession.signIns = 2; // a sign-in replaced the session ...
    webSession.listener?.('SIGNED_IN', { userId: 'teacher-1' }); // ... which re-arms the handler
    webSession.principal = null; // then its refresh fenced the client
    const { error, promise } = terminal(await send('/students'));
    await expect(promise).rejects.toBe(error);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/auth');
  });
});

describe('verify: a purge abandoned because a sign-in started during it', () => {
  const originalLocation = window.location;
  let assign: ReturnType<typeof vi.fn>;
  const handler = () => {
    const handlers: unknown = Reflect.get(backendApi.interceptors.response as object, 'handlers');
    const fns = (Array.isArray(handlers) ? handlers : [])
      .map((h: unknown) => (typeof h === 'object' && h !== null ? Reflect.get(h, 'rejected') : null))
      .filter((fn: unknown): fn is (value: unknown) => Promise<unknown> => typeof fn === 'function');
    return fns[fns.length - 1];
  };
  const stamped = (generation: number) => ({
    response: { status: 401 }, config: { url: '/x', _retry: true, _signInGeneration: generation },
  });

  beforeEach(() => {
    assign = vi.fn();
    Object.defineProperty(window, 'location', { configurable: true, value: { pathname: '/dashboard', assign } });
  });
  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it('holds: the OLD principal flush completes, no logout/redirect, and a later revocation is handled afresh', async () => {
    vi.clearAllMocks();
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    flushClientSessionData.mockReset();
    let flushed = 0;
    flushClientSessionData.mockImplementation(async () => {
      if (flushed === 0) webSession.signIns = 11; // a different principal's sign-in replaces the session mid-flush
      flushed += 1;
    });
    webSession.signIns = 10;
    webSession.listener?.('SIGNED_IN', { userId: 'old-principal' });
    const first = stamped(10);
    await expect(handler()(first)).rejects.toBe(first);
    expect(flushed).toBe(1); // the old principal's client data WAS flushed before the abandon check
    expect(webSession.logout).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();

    // The new session is later revoked too: the cleared cleanup runs again for it.
    const later = stamped(11);
    await expect(handler()(later)).rejects.toBe(later);
    expect(flushed).toBe(2);
    expect(webSession.logout).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/auth');
  });
});
