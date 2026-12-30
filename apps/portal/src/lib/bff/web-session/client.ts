/**
 * FR-005 typed client for the four ADR-005 web-session endpoints.
 *
 * - same-origin `/api` paths only, `credentials: 'include'`, never an
 *   Authorization header: the opaque `__Host-bp_session` cookie is HttpOnly
 *   and invisible to this code;
 * - unsafe session requests (refresh, logout) carry the session-bound CSRF
 *   value in `X-BP-CSRF`; login has no session yet and the backend proves it
 *   with Origin and Fetch Metadata instead;
 * - a response that carries a provider token is dropped and rejected as a
 *   `contract` error, so no provider credential reaches application state;
 * - the CSRF value lives only in this closure's memory. Navigation recovery
 *   persists only a non-authorizing tab deadline, never identity or credentials;
 * - sign-in and refresh answer only the subject reference and the CSRF value
 *   (ADR-007 §7), so both then read the principal from the stage-two status
 *   read and require the same subject reference there. When that read is
 *   refused with the registered release 503 the ceremony still stands, as the
 *   typed operations-not-enabled state (no principal, CSRF kept).
 */
import { unwrap } from '@/lib/api/auth/web-session-helpers';
import { boundedFetch } from '@/lib/web-session/bounded-fetch';
import { readStatusWithRetry } from '@/lib/web-session/status-throttle-retry';
import { navigationSafeRefresh, readStatusAfterNavigation } from '@/lib/web-session/navigation-refresh';
import {
  BFF_CSRF_HEADER,
  BFF_WEB_SESSION_PATHS,
  BFF_RELEASE_UNAVAILABLE_CODE,
  BffWebSessionError,
  carriesProviderToken,
  errorKindForStatus,
  parsePreprincipalAnswer,
  parseSessionStatus,
  type BffPreprincipalAnswer,
  type BffSignedIn,
  type BffWebSessionStatus,
} from './contract';

export interface BffWebSessionClient {
  login(email: string, password: string): Promise<BffSignedIn>;
  status(): Promise<BffWebSessionStatus>;
  refresh(): Promise<BffSignedIn>;
  logout(): Promise<void>;
  /** In-memory CSRF value for other same-origin unsafe requests, or null. */
  csrfToken(): string | null;
}

export type BffFetch = (input: string, init: RequestInit) => Promise<Response>;

const BASE_INIT: RequestInit = Object.freeze({
  credentials: 'include',
  cache: 'no-store',
  // A redirected session ceremony is not the contract; never follow one.
  redirect: 'error',
  mode: 'same-origin',
});

/** True for the registered ADR-007 release-disabled 503; any other 503 body is not. */
async function isRegisteredReleaseRefusal(response: Response): Promise<boolean> {
  if (response.status !== 503) return false;
  try {
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null && 'code' in body
      && body.code === BFF_RELEASE_UNAVAILABLE_CODE;
  } catch {
    return false;
  }
}

async function readJson(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  try {
    return unwrap<unknown>(await response.json());
  } catch {
    throw new BffWebSessionError('contract', response.status);
  }
}

export function createBffWebSessionClient(
  fetchImpl: BffFetch = (input, init) => globalThis.fetch(input, init),
  currentProof?: () => string | null,
): BffWebSessionClient {
  let csrf: string | null = null;
  // Feature 42 FR-012: a hung session request ends as a lost response (bounded-fetch.ts).
  const bounded = boundedFetch(fetchImpl);

  async function send(path: string, init: RequestInit): Promise<Response> {
    try {
      return await bounded(path, { ...BASE_INIT, ...init });
    } catch {
      throw new BffWebSessionError('unavailable', null);
    }
  }

  async function expectStatus(response: Response): Promise<BffWebSessionStatus> {
    if (response.status < 200 || response.status >= 300) {
      if (response.status === 401) csrf = null;
      throw new BffWebSessionError(errorKindForStatus(response.status), response.status);
    }
    const body = await readJson(response);
    let parsed: BffWebSessionStatus;
    try {
      parsed = parseSessionStatus(body, response.status);
    } catch (error) {
      // The offending body is dropped here: it is never stored or returned.
      csrf = null;
      throw error;
    }
    csrf = parsed.csrfToken;
    return parsed;
  }

  /**
   * A §7 answer, then the principal from status; another subject there is a contract break.
   * The registered release 503 on that read keeps the answer's CSRF and subject: no principal.
   */
  async function expectAnswer(response: Response): Promise<BffSignedIn> {
    if (response.status < 200 || response.status >= 300) {
      if (response.status === 401) csrf = null;
      throw new BffWebSessionError(errorKindForStatus(response.status), response.status);
    }
    const body = await readJson(response);
    let answer: BffPreprincipalAnswer;
    try {
      answer = parsePreprincipalAnswer(body, response.status);
    } catch (error) {
      csrf = null;
      throw error;
    }
    csrf = answer.csrfToken;
    const statusResponse = await readStatus();
    // INV-SEC-197: the ceremony stood and set its cookie; a throttled read is no refusal of it.
    if (statusResponse.status === 429) {
      throw new BffWebSessionError('busy', 429, false, answer);
    }
    if (await isRegisteredReleaseRefusal(statusResponse)) {
      return Object.freeze({ principal: null, subjectReference: answer.subjectReference, csrfToken: answer.csrfToken, operationsEnabled: false });
    }
    const current = await expectStatus(statusResponse);
    if (current.principal.subjectReference !== answer.subjectReference) {
      csrf = null;
      throw new BffWebSessionError('contract', response.status);
    }
    return current;
  }

  async function csrfForMutation(): Promise<string> {
    const proof = currentProof ? currentProof() : csrf;
    if (proof !== null) return proof;
    // After a reload the value exists only server-side; status re-derives it.
    const current = await status();
    return current.csrfToken;
  }

  /** Every status read: a 429 is retried within bounds (status-throttle-retry.ts), never a verdict. */
  function readStatus(): Promise<Response> {
    return readStatusAfterNavigation(() => readStatusWithRetry(() =>
      send(BFF_WEB_SESSION_PATHS.status, { method: 'GET', headers: { Accept: 'application/json' } })
    ));
  }

  async function status(): Promise<BffWebSessionStatus> {
    const response = await readStatus();
    // Kept distinct so a caller can tell the release refusal from an outage (ADR-007 §7).
    if (await isRegisteredReleaseRefusal(response)) throw new BffWebSessionError('unavailable', 503, true);
    return expectStatus(response);
  }

  return {
    async login(email, password) {
      const response = await send(BFF_WEB_SESSION_PATHS.login, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      return expectAnswer(response);
    },

    status,

    async refresh() {
      const token = await csrfForMutation();
      const response = await navigationSafeRefresh(() => send(BFF_WEB_SESSION_PATHS.refresh, {
        method: 'POST',
        keepalive: true,
        headers: { Accept: 'application/json', [BFF_CSRF_HEADER]: token },
      }));
      return expectAnswer(response);
    },

    async logout() {
      let token: string;
      try {
        token = await csrfForMutation();
      } catch (error) {
        // No live session means there is nothing left to revoke.
        if (error instanceof BffWebSessionError && error.kind === 'unauthenticated') return;
        throw error;
      }
      const response = await send(BFF_WEB_SESSION_PATHS.logout, {
        method: 'POST',
        headers: { [BFF_CSRF_HEADER]: token },
      });
      if (response.status === 401) {
        csrf = null;
        return;
      }
      if (response.status < 200 || response.status >= 300) {
        throw new BffWebSessionError(errorKindForStatus(response.status), response.status);
      }
      csrf = null;
      const body = await readJson(response);
      if (body !== undefined && carriesProviderToken(body)) {
        throw new BffWebSessionError('contract', response.status);
      }
    },

    csrfToken() {
      return csrf;
    },
  };
}
