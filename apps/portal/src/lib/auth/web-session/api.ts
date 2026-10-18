import { WEB_SESSION_API_BASE } from './mode';
import { parseCsrfToken, parseWebSession, type WebSession } from './contract';

/** Outcomes of one transition request; never carries a provider credential. */
export type WebSessionFailure =
  | { kind: 'unauthenticated' }
  | { kind: 'refused' }
  | { kind: 'throttled' }
  | { kind: 'unavailable' };
export type WebSessionResult = { kind: 'session'; session: WebSession } | WebSessionFailure;
export type WebSessionCsrfResult = { kind: 'csrf'; csrfToken: string } | WebSessionFailure;
export type WebSessionLogoutResult = { kind: 'signed-out' } | WebSessionFailure;

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

const BASE = `${WEB_SESSION_API_BASE}/auth/web-session`;

function failure(response: Response | null): WebSessionFailure {
  if (response?.status === 401) return { kind: 'unauthenticated' };
  if (response?.status === 403) return { kind: 'refused' };
  if (response?.status === 429) return { kind: 'throttled' };
  // 503 (runtime disabled), other 5xx, malformed bodies and network loss are
  // all "unavailable": never a reason to fall back to another credential.
  return { kind: 'unavailable' };
}

async function body(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * The five ADR-005 transition routes over same-origin fetch. The browser
 * attaches the HttpOnly cookie itself; JavaScript never sees it. Unsafe calls
 * carry the in-memory CSRF value. Responses are never cached.
 */
export function createWebSessionApi(
  fetcher: FetchLike = (input, init) => fetch(input, init),
) {
  async function send(
    path: string,
    init: RequestInit & { headers?: Record<string, string> },
  ): Promise<Response | null> {
    try {
      return await fetcher(`${BASE}/${path}`, {
        ...init,
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: { Accept: 'application/json', ...init.headers },
      });
    } catch {
      return null;
    }
  }
  async function session(response: Response | null): Promise<WebSessionResult> {
    if (!response?.ok) return failure(response);
    const parsed = parseWebSession(await body(response));
    return parsed ? { kind: 'session', session: parsed } : { kind: 'unavailable' };
  }
  return {
    async login(email: string, password: string): Promise<WebSessionResult> {
      return session(
        await send('login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        }),
      );
    },
    async current(): Promise<WebSessionResult> {
      return session(await send('current', { method: 'GET' }));
    },
    async csrf(): Promise<WebSessionCsrfResult> {
      const response = await send('csrf', { method: 'GET' });
      if (!response?.ok) return failure(response);
      const csrfToken = parseCsrfToken(await body(response));
      return csrfToken ? { kind: 'csrf', csrfToken } : { kind: 'unavailable' };
    },
    async refresh(csrfToken: string): Promise<WebSessionResult> {
      return session(
        await send('refresh', {
          method: 'POST',
          headers: { 'X-BP-CSRF': csrfToken },
        }),
      );
    },
    async logout(csrfToken: string | null): Promise<WebSessionLogoutResult> {
      const response = await send('logout', {
        method: 'POST',
        headers: csrfToken ? { 'X-BP-CSRF': csrfToken } : {},
      });
      return response?.ok ? { kind: 'signed-out' } : failure(response);
    },
  };
}

export type WebSessionApi = ReturnType<typeof createWebSessionApi>;
