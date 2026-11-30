/** #521 recovery intent rebased onto the existing cookie-only session client. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof, getCsrfProof } from '@/lib/web-session/csrf-proof';
import { answerBodyOf, isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
const principal = { userId: '20000000-0000-4000-8000-000000000001', tenantId: null,
  role: 'teacher', mustChangePassword: false };
/** The status read body; ADR-007 §7 sign-in and refresh answer `answer(c)` only. */
const body = (c = 'a', who = principal) => statusBodyOf(who, c.repeat(43));
const answer = (c = 'a', who = principal) => answerBodyOf(who, c.repeat(43));
const wire = (url: string, c = 'a', who = principal) => (isStatusUrl(url) ? body(c, who) : answer(c, who));
const json = (value: unknown = body(), status = 200) => new Response(
  status === 204 ? null : JSON.stringify({ success: true, data: value }), { status },
);
function flag(value = false) { return { value, get() { return this.value; }, set(v: boolean) { this.value = v; } }; }
const purge = async () => undefined;
beforeEach(() => { clearCsrfProof(); sessionStorage.clear(); });
afterEach(() => vi.unstubAllGlobals());

describe('cookie session recovery and terminal fences', () => {
  it('obtains fresh CSRF on reload before completing a pending logout', async () => {
    const pendingLogout = flag(true);
    let revoked = false;
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/status')) return revoked ? json(null, 401) : json();
      expect(new Headers(init.headers).get('X-BP-CSRF')).toBe('a'.repeat(43));
      revoked = true;
      return json(null, 204);
    });
    const client = createBffSessionClient({ fetch, purge, pendingLogout });
    await client.bootstrap();
    expect(client.getState().kind).toBe('anonymous');
    expect(fetch.mock.calls.map(([url]) => url.split('/').pop()).slice(0, 2)).toEqual(['status', 'logout']);
    expect(pendingLogout.value).toBe(false);
  });

  it('keeps an unconfirmed pending logout locked without re-adopting a live cookie', async () => {
    const pendingLogout = flag(true);
    const fetch = vi.fn(async (url: string) => url.endsWith('/status') ? json() : json({}, 503));
    const client = createBffSessionClient({ fetch, purge, pendingLogout });
    await client.bootstrap();
    expect(client.getState().kind).toBe('anonymous');
    expect(pendingLogout.value).toBe(true);
    expect(fetch.mock.calls.filter(([url]) => url.endsWith('/status'))).toHaveLength(1);
    expect(getCsrfProof()).toBeNull();
  });

  it('cannot bypass an ambiguous refresh fence through a subsequent status probe', async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith('/refresh')) throw new TypeError('lost');
      return json(wire(url));
    });
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    await client.login('staff@school.test', 'password');
    await expect(client.refresh()).resolves.toBe('reauth_required');
    const before = fetch.mock.calls.length;
    await client.status();
    await client.refresh();
    expect(fetch.mock.calls).toHaveLength(before);
    expect(client.getState().kind).toBe('reauth_required');
    await client.login('staff@school.test', 'password');
    expect(client.getState().kind).toBe('authenticated');
  });

  it('discards a status response begun before handle rotation', async () => {
    let resolve!: (response: Response) => void;
    let live = 'a';
    let statusReads = 0;
    const fetch = vi.fn(async (url: string) => {
      // The status read after sign-in and after refresh answer at once; the second read (the old one) waits.
      if (url.endsWith('/status')) {
        statusReads += 1;
        return statusReads === 2 ? new Promise<Response>((r) => { resolve = r; }) : json(body(live));
      }
      live = url.endsWith('/refresh') ? 'b' : 'a';
      return json(answer(live));
    });
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    await client.login('staff@school.test', 'password');
    const oldStatus = client.status();
    await client.refresh();
    resolve(json(body('a')));
    await oldStatus;
    expect(getCsrfProof()).toBe('b'.repeat(43));
  });
  it('finishes an older denial purge before accepting a new login', async () => {
    let release!: () => void;
    let started!: () => void;
    const purging = new Promise<void>((r) => { started = r; });
    const gate = new Promise<void>((r) => { release = r; });
    const fetch = vi.fn(async (url: string) => json(wire(url)));
    const client = createBffSessionClient({ fetch, pendingLogout: flag(), purge: async () => {
      started();
      await gate;
      clearCsrfProof();
    } });
    await client.login('staff@school.test', 'password');
    const fence = client.fenceFromDenial();
    await purging;
    const signingIn = client.login('staff@school.test', 'password');
    await Promise.resolve();
    // Only the first sign-in reached the wire: its answer and its status read.
    expect(fetch).toHaveBeenCalledTimes(2);
    release();
    await fence;
    await signingIn;
    expect(client.getState().kind).toBe('authenticated');
    expect(getCsrfProof()).toBe('a'.repeat(43));
  });

  it('does not publish authentication while logout waits for rotation', async () => {
    let release!: (response: Response) => void;
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith('/refresh')) return new Promise<Response>((r) => { release = r; });
      return url.endsWith('/logout') ? json(null, 204) : json(wire(url));
    });
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    await client.login('staff@school.test', 'password');
    const observed: string[] = [];
    client.subscribe(() => observed.push(client.getState().kind));
    const rotating = client.refresh();
    const ending = client.logout();
    // The wire attaches the current proof before issuing the request.
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    release(json(answer('b')));
    await rotating;
    await ending;
    expect(observed).not.toContain('authenticated');
    expect(getCsrfProof()).toBeNull();
  });

  it('locks A before purging on an A-to-B cookie transition', async () => {
    let release!: () => void;
    let started!: () => void;
    const purging = new Promise<void>((r) => { started = r; });
    const gate = new Promise<void>((r) => { release = r; });
    let who = principal;
    const fetch = vi.fn(async (url: string) => json(wire(url, 'b', who)));
    const client = createBffSessionClient({ fetch, pendingLogout: flag(), purge: async (reason, owner) => {
      expect(reason).toBe('principal-changed');
      expect(owner).toBe(principal.userId);
      started();
      await gate;
    } });
    await client.login('a@school.test', 'password');
    who = { ...principal, userId: '20000000-0000-4000-8000-000000000002' };
    const changing = client.status();
    await purging;
    expect(client.getState().kind).toBe('anonymous');
    expect(getCsrfProof()).toBeNull();
    release();
    await changing;
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: who });
    expect(getCsrfProof()).toBe('b'.repeat(43));
  });

  it('reconciles an unconfirmed logout before a fresh login so it cannot revoke the new session', async () => {
    const pendingLogout = flag(true);
    let online = false;
    let live = true;
    const fetch = vi.fn(async (url: string) => {
      if (!online) throw new TypeError('offline');
      if (url.endsWith('/logout')) { live = false; return json(null, 204); }
      if (url.endsWith('/login')) { live = true; return json(answer('b')); }
      return live ? json(body('b')) : json(null, 401);
    });
    const client = createBffSessionClient({ fetch, purge, pendingLogout });
    await expect(client.login('staff@school.test', 'password')).resolves.toEqual({ ok: false, reason: 'offline' });
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/login'))).toBe(false);
    expect(pendingLogout.value).toBe(true);
    online = true;
    await expect(client.login('staff@school.test', 'password')).resolves.toMatchObject({ ok: true });
    const order = fetch.mock.calls.map(([url]) => url.split('/').pop());
    expect(order.indexOf('logout')).toBeLessThan(order.lastIndexOf('login'));
    expect(pendingLogout.value).toBe(false);
    await client.status();
    expect(client.getState().kind).toBe('authenticated');
    expect(fetch.mock.calls.filter(([url]) => url.endsWith('/logout'))).toHaveLength(1);
  });
});
