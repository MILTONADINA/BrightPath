/**
 * Feature 42 FR-012/FR-018 with feature 21 FR-019: a refresh asked for while a sign-in is in flight must not fence
 * that sign-in. Staging run 5 (instrumented run-173717) recorded the order reproduced here: the invitation accept
 * page signs in again (client epoch 3); a background read still carrying the pre-tenant cookie is answered 401 and
 * asks for a refresh, which starts after the sign-in (epoch 4) and is refused 401; the client fenced (epoch 5), so
 * the sign-in's 200 was discarded as stale and the invitee was left signed out on an empty form.
 *
 * The sign-in replaces the handle the refresh would rotate, so the refresh shares the sign-in's outcome instead.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof } from '@/lib/web-session/csrf-proof';

const principal = { userId: '20000000-0000-4000-8000-000000000021', tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher', mustChangePassword: false };
const json = (status = 200) => new Response(
  JSON.stringify(status === 200 ? { success: true, data: { principal, csrfToken: 'r'.repeat(43) } } : { success: false }),
  { status },
);
const flag = () => ({ value: false, get() { return this.value; }, set(v: boolean) { this.value = v; } });
const purge = async () => undefined;

/** A wire whose login answer is held until released, and whose refresh is refused (the replaced handle). */
function heldLoginWire() {
  let release: (() => void) | null = null;
  const fetch = vi.fn(async (url: string) => {
    if (url.endsWith('/login')) {
      await new Promise<void>((resolve) => { release = resolve; });
      return json();
    }
    if (url.endsWith('/refresh')) return json(401);
    return json();
  });
  return { fetch, release: () => release?.() };
}

beforeEach(() => { clearCsrfProof(); sessionStorage.clear(); });

describe('refresh requested while a sign-in is in flight', () => {
  it('the rebind race: the sign-in still lands and the refresh reports refreshed, with no refresh sent and no fence', async () => {
    const wire = heldLoginWire();
    const client = createBffSessionClient({ fetch: wire.fetch, purge, pendingLogout: flag() });
    const signIn = client.login('invitee@school.test', 'password');
    await vi.waitFor(() => expect(wire.fetch.mock.calls.some(([url]) => String(url).endsWith('/login'))).toBe(true));

    const refresh = client.refresh(); // the background 401 on the old cookie
    wire.release();

    await expect(signIn).resolves.toMatchObject({ ok: true });
    await expect(refresh).resolves.toBe('refreshed');
    expect(client.getState().kind).toBe('authenticated');
    expect(wire.fetch.mock.calls.filter(([url]) => String(url).endsWith('/refresh'))).toHaveLength(0);
  });

  it('a refreshed outcome is shared only with a sign-in that succeeded: a refused sign-in reports reauth_required', async () => {
    const fetch = vi.fn(async (url: string) => (String(url).endsWith('/login') ? json(401) : json(401)));
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    const signIn = client.login('invitee@school.test', 'wrong');
    const refresh = client.refresh();
    await expect(signIn).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    await expect(refresh).resolves.toBe('reauth_required');
  });

  it('counts a sign-in from its start, and a refresh with no sign-in in flight still rotates and fences as before', async () => {
    const fetch = vi.fn(async (url: string) => (String(url).endsWith('/refresh') ? json(401) : json()));
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag() });
    expect(client.signIns.generation()).toBe(0);
    const signIn = client.login('staff@school.test', 'password');
    expect(client.signIns.generation()).toBe(1);
    await signIn;
    await expect(client.refresh()).resolves.toBe('reauth_required');
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/refresh'))).toHaveLength(1);
    expect(client.getState().kind).toBe('reauth_required');
  });
});
