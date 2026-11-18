/**
 * Same-origin client for the ADR-005 session endpoints (`/api/v1/auth/web-session`).
 *
 * The session handle lives only in the HttpOnly `__Host-bp_session` cookie and
 * is never readable here. The session-bound CSRF value returned by the server
 * is kept in module memory only: never in localStorage, sessionStorage,
 * IndexedDB, a cache or a URL. Errors expose a coarse code, never which of
 * Origin / Fetch Metadata / CSRF failed.
 */

export const BFF_SESSION_BASE_PATH = '/api/v1/auth/web-session';
export const BFF_CSRF_HEADER_NAME = 'x-bp-csrf';

export interface BffPrincipalSummary {
  userId: string;
  tenantId: string | null;
  role: string;
  mustChangePassword: boolean;
}

export interface BffSessionStatus {
  principal: BffPrincipalSummary;
  csrfToken: string;
}

export type BffSessionErrorCode =
  | 'SESSION_ENDED'
  | 'REQUEST_NOT_VERIFIED'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'REJECTED';

export class BffSessionError extends Error {
  constructor(
    readonly code: BffSessionErrorCode,
    readonly status: number,
  ) {
    super(code);
    this.name = 'BffSessionError';
  }
}

type Fetcher = typeof fetch;

/** Mirrors the identity events the portal session manager already understands. */
export type BffSessionEvent = 'SIGNED_IN' | 'TOKEN_REFRESHED' | 'SIGNED_OUT';
export type BffSessionListener = (
  event: BffSessionEvent,
  principal: BffPrincipalSummary | null,
) => void;

function errorFor(status: number): BffSessionError {
  if (status === 401) return new BffSessionError('SESSION_ENDED', status);
  if (status === 403) return new BffSessionError('REQUEST_NOT_VERIFIED', status);
  if (status === 429) return new BffSessionError('RATE_LIMITED', status);
  if (status >= 500) return new BffSessionError('UNAVAILABLE', status);
  return new BffSessionError('REJECTED', status);
}

function isStatus(value: unknown): value is BffSessionStatus {
  if (typeof value !== 'object' || value === null) return false;
  const { principal, csrfToken } = value as Partial<BffSessionStatus>;
  return (
    typeof csrfToken === 'string' &&
    typeof principal === 'object' &&
    principal !== null &&
    typeof principal.userId === 'string'
  );
}

/** The API wraps payloads as `{ success, data }`; accept either shape. */
function unwrap(body: unknown): unknown {
  if (typeof body === 'object' && body !== null && 'data' in body) {
    return (body as { data: unknown }).data;
  }
  return body;
}

export function createBffSessionClient(fetcher: Fetcher = (...args) => fetch(...args)) {
  let csrfToken: string | null = null;
  let principal: BffPrincipalSummary | null = null;
  const listeners = new Set<BffSessionListener>();

  function notify(event: BffSessionEvent): void {
    for (const listener of [...listeners]) listener(event, principal);
  }

  async function call(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    // Unsafe session calls carry the CSRF value when one is held; login has none yet.
    if (method === 'POST' && csrfToken) headers[BFF_CSRF_HEADER_NAME] = csrfToken;
    let response: Response;
    try {
      response = await fetcher(`${BFF_SESSION_BASE_PATH}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        // The cookie is browser-managed; no Authorization header is ever set.
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
      });
    } catch {
      throw new BffSessionError('UNAVAILABLE', 0);
    }
    if (!response.ok) throw errorFor(response.status);
    return response;
  }

  async function adopt(response: Response): Promise<BffSessionStatus> {
    const parsed = unwrap(await response.json().catch(() => null));
    if (!isStatus(parsed)) throw new BffSessionError('REJECTED', response.status);
    csrfToken = parsed.csrfToken;
    principal = parsed.principal;
    return parsed;
  }

  return {
    /** Password sign-in; the server sets the cookie, we keep only the CSRF value in memory. */
    async login(email: string, password: string): Promise<BffSessionStatus> {
      const status = await adopt(await call('POST', '/login', { email, password }));
      notify('SIGNED_IN');
      return status;
    },
    /** Reads the current principal and CSRF value, e.g. after a page reload. */
    async loadStatus(): Promise<BffSessionStatus> {
      return adopt(await call('GET', '/status'));
    },
    /** Subscribes to sign-in, refresh and sign-out; returns the unsubscribe function. */
    subscribe(listener: BffSessionListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Rotates the handle; true when a fresh session is held, false when it ended. */
    async refresh(): Promise<boolean> {
      try {
        await adopt(await call('POST', '/refresh'));
        notify('TOKEN_REFRESHED');
        return true;
      } catch (error) {
        if (error instanceof BffSessionError && error.code === 'SESSION_ENDED') {
          csrfToken = null;
          principal = null;
          notify('SIGNED_OUT');
          return false;
        }
        throw error;
      }
    },
    /** Revokes the session server-side; local state is dropped even if the call fails. */
    async logout(): Promise<void> {
      try {
        await call('POST', '/logout');
      } finally {
        csrfToken = null;
        principal = null;
        notify('SIGNED_OUT');
      }
    },
    getCsrfToken: (): string | null => csrfToken,
    getPrincipal: (): BffPrincipalSummary | null => principal,
  };
}

export type BffSessionClient = ReturnType<typeof createBffSessionClient>;

/** Process-wide instance used by the portal transport and sign-in/out seams. */
export const bffSession: BffSessionClient = createBffSessionClient();
