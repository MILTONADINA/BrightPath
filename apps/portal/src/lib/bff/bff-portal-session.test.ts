import { describe, expect, it, vi } from 'vitest';
import { bffPortalSession } from './bff-portal-session';
import { createBffSessionClient } from './bff-session-client';

const principal = { userId: 'u-1', tenantId: null, role: 'teacher', mustChangePassword: false };

describe('FR-004 BFF portal session adapter and events', () => {
  it('FR-004 the adapter session carries identity only and no credential', () => {
    const session = bffPortalSession(principal);
    expect(session.user.id).toBe('u-1');
    expect(session.access_token).toBe('');
    expect(session.refresh_token).toBe('');
  });

  it('FR-004 sign-in, refresh and sign-out notify subscribers; unsubscribe stops them', async () => {
    const ok = () =>
      new Response(JSON.stringify({ principal, csrfToken: 'c'.repeat(43) }), { status: 200 });
    const client = createBffSessionClient((async (url: string) =>
      url.endsWith('/logout') ? new Response(null, { status: 204 }) : ok()) as unknown as typeof fetch);
    const listener = vi.fn();
    const off = client.subscribe(listener);

    await client.login('a@example.test', 'pw');
    await client.refresh();
    await client.logout();
    expect(listener.mock.calls.map((c) => c[0])).toEqual(['SIGNED_IN', 'TOKEN_REFRESHED', 'SIGNED_OUT']);
    expect(listener.mock.calls[0][1]).toEqual(principal);
    expect(listener.mock.calls[2][1]).toBeNull();

    off();
    await client.login('a@example.test', 'pw');
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
