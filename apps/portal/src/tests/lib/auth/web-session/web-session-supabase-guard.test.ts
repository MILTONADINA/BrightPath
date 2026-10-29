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
  WebSessionCeremonyUnavailableError,
} from '@/lib/auth/web-session/supabase-guard';
import { CANARIES, PROVIDER_ACCESS_CANARY, scriptReadableState } from './web-session-fake-backend';
import { double } from '../../../helpers/test-double';

/**
 * Independent of the implementation's own set (a method dropped from the guard
 * must fail here): every GoTrue method that creates, restores, rotates, links
 * or steps up a browser session, plus provider-token verification that would
 * reach the network. Reviewed against @supabase/supabase-js 2.111.0.
 */
const MUST_REFUSE = [
  'signInWithPassword',
  'signInWithOtp',
  'signInWithOAuth',
  'signInWithIdToken',
  'signInWithSSO',
  'signInWithWeb3',
  'signInWithEthereum',
  'signInWithSolana',
  'signInWithPasskey',
  'signInAnonymously',
  'signUp',
  'verifyOtp',
  'exchangeCodeForSession',
  'refreshSession',
  'setSession',
  'reauthenticate',
  'updateUser',
  'resend',
  'resetPasswordForEmail',
  'linkIdentity',
  'linkIdentityIdToken',
  'linkIdentityOAuth',
  'unlinkIdentity',
  'registerPasskey',
  'startAutoRefresh',
  'getClaims',
  'fetchJwk',
] as const;
/** Public methods that may stay live, each with the reason it cannot place a session. */
const ALLOWED: Record<string, string> = {
  getSession: 'reads the no-op storage: always empty',
  getUser: 'answered from the server-confirmed principal, token-free',
  getUserIdentities: 'reads through the real getUser, which has no session and no network',
  onAuthStateChange: 'subscribes only; no session is ever emitted',
  signOut: 'with no session it removes nothing and makes no request',
  stopAutoRefresh: 'stops a ticker that never starts',
  initialize: 'detectSessionInUrl is off and storage is a no-op',
  dispose: 'releases listeners',
  isThrowOnErrorEnabled: 'configuration read',
};
/** Session-bearing namespaces: every member, at any depth, must be refused. */
const MUST_REFUSE_NAMESPACES = ['mfa', 'admin', 'oauth', 'passkey'] as const;
/** GoTrueClient's own object-valued state, which is not a callable API surface. */
const INTERNAL_STATE = [
  'userStorage',
  'memoryStorage',
  'stateChangeEmitters',
  'autoRefreshTicker',
  'autoRefreshTickTimeout',
  'visibilityChangedCallback',
  'refreshingDeferred',
  'lastRefreshFailure',
  'initializePromise',
  'lock',
  'pendingInLock',
  'broadcastChannel',
  'experimental',
  'headers',
  'storage',
];

function prototypeMethods(target: object): string[] {
  const names = new Set<string>();
  for (let proto = Object.getPrototypeOf(target); proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      const value = Object.getOwnPropertyDescriptor(proto, name)?.value;
      if (name !== 'constructor' && typeof value === 'function') names.add(name);
    }
  }
  return [...names].sort();
}
const publicMethods = (target: object) => prototypeMethods(target).filter((name) => !name.startsWith('_'));
const privateMethods = (target: object) => prototypeMethods(target).filter((name) => name.startsWith('_'));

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

  const realClient = () =>
    createClient('https://project.supabase.example', 'publishable-key', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: fetchSpy },
    });

  it('classifies every public method and namespace of the installed GoTrueClient', () => {
    const real = double<Record<string, unknown>>(realClient().auth);
    const methods = publicMethods(real);
    const unclassified = methods.filter(
      (name) => !(MUST_REFUSE as readonly string[]).includes(name) && !(name in ALLOWED),
    );
    // A supabase-js upgrade that adds a method fails here until it is reviewed.
    expect(unclassified).toEqual([]);
    // Every named method exists, so neither list can go stale silently.
    for (const name of [...MUST_REFUSE, ...Object.keys(ALLOWED)]) expect(methods).toContain(name);
    const objects = Object.keys(real).filter(
      (key) => !key.startsWith('_') && typeof real[key] === 'object',
    );
    expect(
      objects.filter(
        (key) =>
          !(MUST_REFUSE_NAMESPACES as readonly string[]).includes(key) &&
          !INTERNAL_STATE.includes(key),
      ),
    ).toEqual([]);
    for (const name of MUST_REFUSE_NAMESPACES) expect(objects).toContain(name);
  });

  it('refuses every independently named session-acquiring call locally, without network I/O', async () => {
    const real = double<Record<string, Record<string, unknown>>>(realClient().auth);
    const client = guardBrowserAuth(realClient());
    const auth = double<AnyAuth>(client.auth);
    for (const method of MUST_REFUSE) {
      await expectRefusal(
        () => (auth[method] as (...args: unknown[]) => unknown)({ email: 'a@b.example', password: 'x' }),
        method,
      );
    }
    // Every member of each session-bearing namespace, enumerated from the real
    // client, plus nested members such as mfa.webauthn.register.
    for (const name of MUST_REFUSE_NAMESPACES) {
      const members = Object.keys(real[name]);
      expect(members.length).toBeGreaterThan(0);
      const guardedNamespace = auth[name] as Record<string, (...args: unknown[]) => unknown>;
      for (const member of members)
        await expectRefusal(() => guardedNamespace[member]({}), `${name}.${member}`);
    }
    // TypeScript-private session machinery is reachable at runtime: refused too.
    const privates = privateMethods(real);
    expect(privates).toEqual(expect.arrayContaining(['_refreshAccessToken', '_saveSession']));
    for (const name of privates)
      await expectRefusal(() => (auth[name] as (...args: unknown[]) => unknown)('refresh-canary'), name);
    const webauthn = (auth.mfa as Record<string, Record<string, (...args: unknown[]) => unknown>>).webauthn;
    await expectRefusal(() => webauthn.register({}), 'mfa.webauthn.register');
    expect((auth.mfa as { then?: unknown }).then).toBeUndefined();
    expect((await auth.getSession()).data.session).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(() => {
      (double<{ auth: unknown }>(client)).auth = {};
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
    const auth = double<AnyAuth>(supabase.auth);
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
    const auth = double<AnyAuth>(supabase.auth);
    expect(auth.persistSession).toBe(true);
    expect(auth.autoRefreshToken).toBe(true);
    expect(Object.getOwnPropertyDescriptor(supabase, 'auth')?.writable).toBe(true);
  });
});
