import { getWebSessionStore } from './store';
import { webSessionUser } from './user';

/**
 * INV-SEC-028 / ADR-005 AUTH-WEB-AC-001: in web-session mode the browser
 * Supabase client may exist for non-credential uses, but it must never acquire,
 * refresh, persist or expose a provider session. Every call that would place a
 * Supabase session (or a recovery/MFA/OAuth ceremony result) in the browser is
 * refused locally, without network I/O, with the supabase-js `{ data, error }`
 * shape so existing call sites report it instead of crashing. `getUser()`
 * answers from the server-confirmed web-session principal (token-free), so
 * identity reads keep working; `getSession()` stays empty: no session exists.
 */
export class WebSessionCeremonyUnavailableError extends Error {
  constructor(readonly method: string) {
    super(
      'This sign-in option is not available yet. Please sign in with your email and password.',
    );
    this.name = 'WebSessionCeremonyUnavailableError';
  }
}

/** GoTrue methods that create, rotate, restore or step up a browser session. */
export const SESSION_ACQUIRING_AUTH_METHODS: ReadonlySet<string> = new Set([
  'signInWithPassword',
  'signInWithOtp',
  'signInWithOAuth',
  'signInWithIdToken',
  'signInWithSSO',
  'signInWithWeb3',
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
  'startAutoRefresh',
]);
/** Whole namespaces whose results are sessions or need privileged keys. */
const REFUSED_NAMESPACES: ReadonlySet<string> = new Set(['mfa', 'admin', 'oauth']);

/** Web-session mode keeps nothing: no provider session is ever written anywhere. */
export const NO_BROWSER_AUTH_STORAGE = Object.freeze({
  getItem: (_key: string): string | null => null,
  setItem: (_key: string, _value: string): void => undefined,
  removeItem: (_key: string): void => undefined,
});

/** Identity without credentials: the principal the BFF confirmed, or none. */
function principalUser() {
  return () => {
    const { status, principal } = getWebSessionStore().snapshot();
    if (status === 'signed-in' && principal) {
      return Promise.resolve({ data: { user: webSessionUser(principal) }, error: null });
    }
    const missing = Object.assign(new Error('Auth session missing!'), {
      name: 'AuthSessionMissingError',
    });
    return Promise.resolve({ data: { user: null }, error: missing });
  };
}

function refusal(method: string) {
  return () =>
    Promise.resolve({
      data: { session: null, user: null },
      error: new WebSessionCeremonyUnavailableError(method),
    });
}

/** Replace `client.auth` with a refusing view; allowed reads stay bound to the real client. */
export function guardBrowserAuth<T extends { auth: object }>(client: T): T {
  const auth = client.auth;
  const namespace = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, prop) =>
          typeof prop === 'string' ? refusal(`${name}.${prop}`) : undefined,
      },
    );
  const guarded = new Proxy(auth, {
    get(target, prop) {
      if (typeof prop === 'string' && REFUSED_NAMESPACES.has(prop))
        return namespace(prop);
      if (typeof prop === 'string' && SESSION_ACQUIRING_AUTH_METHODS.has(prop))
        return refusal(prop);
      if (prop === 'getUser') return principalUser();
      const value: unknown = Reflect.get(target, prop);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  Object.defineProperty(client, 'auth', {
    value: guarded,
    configurable: false,
    enumerable: true,
    writable: false,
  });
  return client;
}
