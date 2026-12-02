/**
 * Pure bookkeeping of the session the auth fixture keeps per principal and spec file (auth.fixture.ts).
 *
 * No I/O and no Playwright: the fixture reads cookies and writes the state file; this module decides what is kept.
 * The product allows several live sessions for one principal (a password sign-in does not end an earlier one:
 * backend/src/auth/bff-session-lifecycle.helper.ts passwordLogin, backend/src/auth/bff-web-session.response.ts signIn),
 * so the rules are about which session the harness keeps, not about revocation:
 *
 *  - a sign-in in any context makes its session the kept one (the newest replaces the older);
 *  - a journey that reuses the kept session keeps the cookies it ends with; if it signed out (no cookies left) nothing
 *    is kept, so no later journey restores a session the product has ended;
 *  - a journey that does not reuse the kept session leaves the kept one as it is;
 *  - a refused restore, or a principal forgotten by its journey, keeps nothing.
 *
 * Keys are per spec file and principal (sessionKeyOf): a session kept for one spec file is never restored in another.
 */

export interface SessionBook<C> {
  /** The kept cookies of `key`, or null when nothing is kept. */
  kept(key: string): C[] | null;
  /** A sign-in or a restore succeeded: `cookies` become the kept session (empty cookies keep nothing). */
  replaced(key: string, cookies: readonly C[]): void;
  /** A journey that reuses the kept session ended with `cookiesNow`. No-op when `reuse` is false. */
  journeyEnded(key: string, cookiesNow: readonly C[], reuse: boolean): void;
  /** A restore was refused, or the journey ended the principal's sessions on the server. */
  forgotten(key: string): void;
}

export function sessionKeyOf(spec: string, principal: string): string {
  return JSON.stringify([spec, principal]);
}

export function createSessionBook<C>(): SessionBook<C> {
  const kept = new Map<string, C[]>();
  const set = (key: string, cookies: readonly C[]) => {
    if (cookies.length > 0) kept.set(key, [...cookies]);
    else kept.delete(key);
  };
  return {
    kept(key) {
      return kept.get(key) ?? null;
    },
    replaced(key, cookies) {
      set(key, cookies);
    },
    journeyEnded(key, cookiesNow, reuse) {
      // No cookies left means the journey signed out: nothing is kept, whether or not it reused the session.
      if (cookiesNow.length === 0) {
        kept.delete(key);
        return;
      }
      // Nothing kept for the key means the journey was forgotten or refused: it must not re-keep its own cookies.
      if (!reuse || !kept.has(key)) return;
      kept.set(key, [...cookiesNow]);
    },
    forgotten(key) {
      kept.delete(key);
    },
  };
}
