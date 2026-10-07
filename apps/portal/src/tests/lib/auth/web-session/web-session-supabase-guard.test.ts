/**
 * INV-SEC-028 / ADR-005 AUTH-WEB-AC-001: in web-session mode the browser
 * Supabase client can never acquire, refresh, persist or adopt a provider
 * session. Uses the real supabase-js client; the global test setup's mock of
 * the portal module is bypassed with importActual.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import {
  guardBrowserAuth,
  SESSION_ACQUIRING_AUTH_METHODS,
  WebSessionCeremonyUnavailableError,
} from '@/lib/auth/web-session/supabase-guard';
import { CANARIES, PROVIDER_ACCESS_CANARY, scriptReadableState } from './web-session-fake-backend';

type AnyAuth = Record<string, unknown> & {
  getSession: () => Promise<{ data: { session: unknown } }>;
};

async function expectRefusal(call: () => unknown, method: string) {
  const result = (await call()) as { data: unknown; error: unknown };
  expect(result.data).toEqual({ session: null, user: null });
  // Compared by name: a module reset gives the reimported client its own class copy.
  expect(result.error).toMatchObject({
    name: WebSessionCeremonyUnavailableError.name,
    method,
  });
}

describe('browser Supabase client in web-session mode (INV-SEC-028)', () => {
  const fetchSpy = vi.fn(async () => new Response('{}', { status: 500 }));

  beforeEach(() => {
    fetchSpy.mockClear();
    localStorage.clear();
    sessionStorage.clear();
    vi.stubGlobal('fetch', fetchSpy);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
    window.history.replaceState(null, '', '/');
  });

  it('refuses every session-acquiring call locally, without network I/O', async () => {
    const client = guardBrowserAuth(
      createClient('https://project.supabase.example', 'publishable-key', {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { fetch: fetchSpy },
      }),
    );
    const auth = client.auth as unknown as AnyAuth;
    for (const method of SESSION_ACQUIRING_AUTH_METHODS) {
      await expectRefusal(
        () => (auth[method] as (...args: unknown[]) => unknown)({ email: 'a@b.example', password: 'x' }),
        method,
      );
    }
    const mfa = auth.mfa as Record<string, (...args: unknown[]) => unknown>;
    const admin = auth.admin as Record<string, (...args: unknown[]) => unknown>;
    await expectRefusal(() => mfa.verify({ factorId: 'f', challengeId: 'c', code: '1' }), 'mfa.verify');
    await expectRefusal(() => mfa.challengeAndVerify({ factorId: 'f', code: '1' }), 'mfa.challengeAndVerify');
    await expectRefusal(() => admin.createUser({}), 'admin.createUser');
    expect((await auth.getSession()).data.session).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(() => {
      (client as unknown as { auth: unknown }).auth = {};
    }).toThrow(TypeError);
    expect(scriptReadableState()).toBe(JSON.stringify(['']));
  });

  it('configures the portal client with no persistence, refresh or URL adoption, and refuses sign-in', async () => {
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true');
    // A crafted implicit-flow fragment must never become a browser session.
    window.history.replaceState(
      null,
      '',
      `/auth/callback#access_token=${PROVIDER_ACCESS_CANARY}&refresh_token=${CANARIES[1]}&expires_in=3600&token_type=bearer`,
    );
    const { supabase } = await vi.importActual<typeof import('@/lib/auth/supabase-client')>(
      '@/lib/auth/supabase-client',
    );
    const auth = supabase.auth as unknown as AnyAuth;
    expect(auth.persistSession).toBe(false);
    expect(auth.autoRefreshToken).toBe(false);
    expect(auth.detectSessionInUrl).toBe(false);
    await expectRefusal(
      () => supabase.auth.signInWithPassword({ email: 'a@b.example', password: 'x' }),
      'signInWithPassword',
    );
    await expectRefusal(() => supabase.auth.refreshSession(), 'refreshSession');
    expect((await supabase.auth.getSession()).data.session).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    const visible = scriptReadableState();
    for (const canary of CANARIES) expect(visible).not.toContain(canary);
  });

  it('leaves the legacy (default) client unchanged: the documented ADR-005 non-conformance', async () => {
    const { supabase } = await vi.importActual<typeof import('@/lib/auth/supabase-client')>(
      '@/lib/auth/supabase-client',
    );
    const auth = supabase.auth as unknown as AnyAuth;
    expect(auth.persistSession).toBe(true);
    expect(auth.autoRefreshToken).toBe(true);
    expect(Object.getOwnPropertyDescriptor(supabase, 'auth')?.writable).toBe(true);
  });
});
