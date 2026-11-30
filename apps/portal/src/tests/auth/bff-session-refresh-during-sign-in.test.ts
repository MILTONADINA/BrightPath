/**
 * Feature 42 FR-012/FR-018 with feature 21 FR-019: a refresh asked for while a sign-in is in flight must not fence
 * that sign-in. Staging run 5 (instrumented run-173717) recorded the order reproduced here: the invitation accept
 * page signs in again (client epoch 3); a background read still carrying the pre-tenant cookie is answered 401 and
 * asks for a refresh, which starts after the sign-in (epoch 4) and is refused 401; the client fenced (epoch 5), so
 * the sign-in's 200 was discarded as stale and the invitee was left signed out on an empty form.
 *
 * The sign-in replaces the handle the refresh would rotate, so the refresh shares the sign-in's outcome instead, and
 * reports `refreshed` only when the sign-in is by the principal the session held (the transport then replays the
 * refused request on the new cookie; one person's request is never replayed as another's).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof } from '@/lib/web-session/csrf-proof';
import { answerBodyOf, isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const principal = { userId: '20000000-0000-4000-8000-000000000021', tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher', mustChangePassword: false };
const other = { ...principal, userId: '20000000-0000-4000-8000-000000000099' };
/** ADR-007 §7: sign-in and refresh answer the reference and the CSRF value; status answers the principal. */
const json = (status = 200, who = principal, read: 'answer' | 'status' = 'answer') => new Response(
  JSON.stringify(status === 200
    ? { success: true, data: read === 'status' ? statusBodyOf(who, 'r'.repeat(43)) : answerBodyOf(who, 'r'.repeat(43)) }
    : { success: false }),
  { status },
);
const flag = () => ({ value: false, get() { return this.value; }, set(v: boolean) { this.value = v; } });
const purge = async () => undefined;
const sentTo = (fetch: ReturnType<typeof vi.fn>, path: string) =>
  fetch.mock.calls.filter(([url]) => String(url).endsWith(path)).length;

/**
 * The first sign-in answers at once (the session the page already holds); the next is held until released and
 * answers as `rebindAs`. A refresh is refused (the handle being replaced).
 */
function heldRebindWire(rebindAs = principal) {
  let release: (() => void) | null = null;
  let logins = 0;
  let current = principal; // whose cookie the browser holds: the status read names it
  const fetch = vi.fn(async (url: string) => {
    if (url.endsWith('/login')) {
      logins += 1;
      if (logins === 1) return json();
      await new Promise<void>((resolve) => { release = resolve; });
      current = rebindAs;
      return json(200, rebindAs);
    }
    if (url.endsWith('/refresh')) return json(401);
    return json(200, current, 'status');
  });
  return { fetch, release: () => release?.() };
}

beforeEach(() => { clearCsrfProof(); sessionStorage.clear(); });

describe('refresh requested while a sign-in is in flight', () => {
  it('the rebind race: the sign-in still lands and the refresh reports refreshed, with no refresh sent and no fence', async () => {
    const wire = heldRebindWire();
    const client = createBffSessionClient({ fetch: wire.fetch, purge, pendingLogout: flag() });
    await expect(client.login('invitee@school.test', 'password')).resolves.toMatchObject({ ok: true });
    const rebind = client.login('invitee@school.test', 'password');
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(2));

    const refresh = client.refresh(); // the background 401 on the old cookie
    wire.release();

    await expect(rebind).resolves.toMatchObject({ ok: true });
    await expect(refresh).resolves.toBe('refreshed');
    expect(client.getState().kind).toBe('authenticated');
    expect(sentTo(wire.fetch, '/refresh')).toBe(0);
  });

  it('a sign-in by a DIFFERENT principal is never shared as refreshed: the old request is not replayed as another person', async () => {
    const wire = heldRebindWire(other);
    const client = createBffSessionClient({ fetch: wire.fetch, purge, pendingLogout: flag() });
    await client.login('invitee@school.test', 'password');
    const next = client.login('someone.else@school.test', 'password');
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(2));
    const refresh = client.refresh();
    wire.release();
    await expect(next).resolves.toMatchObject({ ok: true });
    await expect(refresh).resolves.toBe('reauth_required');
  });

  it('a refused sign-in is not shared: the refresh then runs for real and fences', async () => {
    const fetch = vi.fn(async () => json(401));
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    const signIn = client.login('invitee@school.test', 'wrong');
    const refresh = client.refresh();
    await expect(signIn).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    await expect(refresh).resolves.toBe('reauth_required');
    // Shared, it would have left the client untouched. Run for real it fences (with no session there is nothing to send).
    expect(client.getState().kind).toBe('reauth_required');
  });

  it('counts a sign-in once it has replaced the session, and a refresh with no sign-in in flight still rotates and fences as before', async () => {
    const fetch = vi.fn(async (url: string) =>
      String(url).endsWith('/refresh') ? json(401) : json(200, principal, isStatusUrl(url) ? 'status' : 'answer'));
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    expect(client.signIns.generation()).toBe(0);
    const signIn = client.login('staff@school.test', 'password');
    expect(client.signIns.generation()).toBe(0);
    await signIn;
    expect(client.signIns.generation()).toBe(1);
    await expect(client.refresh()).resolves.toBe('reauth_required');
    expect(sentTo(fetch, '/refresh')).toBe(1);
    expect(client.getState().kind).toBe('reauth_required');
  });
});
