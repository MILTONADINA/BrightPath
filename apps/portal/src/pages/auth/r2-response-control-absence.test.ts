import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof, getCsrfProof, setCsrfProof } from '@/lib/web-session/csrf-proof';
import { answerBodyOf, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const principal = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: null,
  role: 'teacher',
  mustChangePassword: false,
};

const CONTROL = 'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001';

describe(CONTROL, () => {
  beforeEach(() => {
    clearCsrfProof();
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(() => vi.restoreAllMocks());

  /** Sign-in is online_only: a sign-in that never reaches the BFF must end
   * `offline` and leave no locally retained intent behind. The browser's
   * only durable stores are localStorage and sessionStorage in this client;
   * IndexedDB is not used by the web-session client (csrf-proof.ts comment).
   * Proves: no intent is written on a network failure. Does NOT prove: device
   * loss, service-worker caches, or any native Drift queue (native sign-in is
   * outside this control's portal scope). */
  it('BP-GLOBAL-AC-005 offline sign-in ends offline and writes no local intent', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    await expect(client.login('teacher@example.test', 'incorrect')).resolves.toEqual({
      ok: false,
      reason: 'offline',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(getCsrfProof()).toBeNull();
    expect(client.getState().kind).not.toBe('authenticated');
  });

  /** A lost or ambiguous refresh (5xx) may have consumed the rotation, so it
   * must never be replayed. Proves: exactly one refresh request is sent and the
   * outcome is not a success. Does NOT prove: server-side rotation state after
   * a lost response; that is covered only by the store-reconstruction test in
   * adr007-preprincipal-effect-cardinality.spec.ts. */
  it('BP-GLOBAL-AC-005 a lost refresh response is never replayed and is not a success', async () => {
    setCsrfProof('a'.repeat(43));
    const fetch = vi.fn(async (_url: string) => new Response('', { status: 502 }));
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    const outcome = await client.refresh();
    expect(outcome).not.toBe('refreshed');
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/refresh'))).toHaveLength(1);
    expect(getCsrfProof()).toBeNull();
  });

  /** AC-006 explicit absence on the client: a stage-one answer that carries
   * date, currency or money fields must not surface them. Proves: the sign-in
   * result and the client state contain none of the injected values. Does NOT
   * prove: the server response is free of those fields; that is proven in
   * backend/src/auth/r2-response-control-http.spec.ts (BP-GLOBAL-AC-006). */
  it('BP-GLOBAL-AC-006 a stage-one answer with date or money fields surfaces none of them', async () => {
    const injected = {
      ...answerBodyOf(principal, 'a'.repeat(43)),
      expiresAt: '2026-12-03',
      amount: '987.65',
      currency: 'KES',
    };
    const fetch = vi.fn(async (url: string) => {
      const data = String(url).endsWith('/status')
        ? statusBodyOf(principal, 'a'.repeat(43))
        : injected;
      return new Response(JSON.stringify({ success: true, data }), { status: 200 });
    });
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    const result = await client.login('teacher@example.test', 'incorrect');
    const serialised = JSON.stringify({ result, state: client.getState() });
    for (const value of ['2026-12-03', '987.65', 'KES']) {
      expect(serialised).not.toContain(value);
    }
  });

  it('BP-GLOBAL-AC-006 a refused sign-in result has only the ok and reason fields', async () => {
    const fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED' } }), {
          status: 401,
        })
    );
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    const result = await client.login('teacher@example.test', 'incorrect');
    expect(Object.keys(result).sort()).toEqual(['ok', 'reason']);
  });
});
