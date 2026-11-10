/**
 * ADR-005 portal transport. Production portal traffic goes through the
 * same-origin /api BFF with the opaque HttpOnly `__Host-bp_session` cookie.
 * Browser JavaScript holds only the session-bound CSRF value, in memory, and
 * never a provider token. Single switch: VITE_BFF_WEB_SESSION, default ON;
 * only the literal 'false' selects the legacy Supabase browser session.
 */
import axios from 'axios';
import { getConfig } from '@/lib/config';
import { prodConsole } from '@/lib/production-logger';

export function isBffWebSessionEnabled(): boolean {
  return import.meta.env.VITE_BFF_WEB_SESSION !== 'false';
}

export const BFF_API_BASE = '/api/v1';
export const BFF_CSRF_HEADER = 'X-BP-CSRF';
const SESSION_PATH = '/auth/web-session';
const SIGN_IN_PATH = '/auth';
// Carries only "the session changed" notices between tabs; never a token.
const SYNC_CHANNEL = 'brightpath-bff-session';

export interface BffPrincipal {
  userId: string;
  tenantId: string | null;
  role: string;
  mustChangePassword: boolean;
}

interface BffSessionBody {
  principal: BffPrincipal;
  csrfToken: string;
}

/** Only the session transport; business calls use backend-api-client. */
export const bffHttp = axios.create({
  baseURL: BFF_API_BASE,
  timeout: getConfig().api.timeout,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let csrfToken: string | null = null;
let principal: BffPrincipal | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let signInRequested = false;
let syncChannel: BroadcastChannel | null = null;
let navigateToSignIn = (path: string): void => {
  window.location.assign(path);
};

export function getBffCsrfToken(): string | null {
  return csrfToken;
}

/** The adopted portal principal; the only identity a browser holds under the BFF. */
export function getBffPrincipal(): BffPrincipal | null {
  return principal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// The global ResponseInterceptor wraps plain payloads as { success, data, meta }.
function unwrapBody(body: unknown): unknown {
  return isRecord(body) && 'success' in body ? body.data : body;
}

function unwrapSession(body: unknown): BffSessionBody {
  const candidate = unwrapBody(body);
  if (
    isRecord(candidate) &&
    typeof candidate.csrfToken === 'string' &&
    isRecord(candidate.principal) &&
    typeof candidate.principal.userId === 'string'
  ) {
    const { principal: next } = candidate;
    return {
      csrfToken: candidate.csrfToken,
      principal: {
        userId: String(next.userId),
        tenantId: typeof next.tenantId === 'string' ? next.tenantId : null,
        role: typeof next.role === 'string' ? next.role : '',
        mustChangePassword: next.mustChangePassword === true,
      },
    };
  }
  throw new Error('Malformed portal session response');
}

function unwrapCsrf(body: unknown): string {
  const candidate = unwrapBody(body);
  if (isRecord(candidate) && typeof candidate.csrfToken === 'string') {
    return candidate.csrfToken;
  }
  throw new Error('Malformed portal session response');
}

function adopt(body: unknown): BffPrincipal {
  const session = unwrapSession(body);
  csrfToken = session.csrfToken;
  principal = session.principal;
  return session.principal;
}

function forget(): void {
  csrfToken = null;
  principal = null;
}

function statusOf(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

/** Tells sibling tabs that the shared cookie session changed. Carries no token. */
function announceChange(): void {
  syncChannel?.postMessage({ type: 'changed' });
}

/**
 * Re-reads the principal and CSRF value after a sibling tab changed the
 * session. Never rotates and never announces, so tabs cannot ping-pong.
 */
async function syncFromSibling(): Promise<void> {
  try {
    const { data } = await bffHttp.get<unknown>(`${SESSION_PATH}/status`);
    adopt(data);
  } catch (error) {
    if (statusOf(error) === 401) forget();
  }
}

/** Session-bound CSRF for the live cookie session; null when there is none. */
async function readCsrf(): Promise<string | null> {
  try {
    const { data } = await bffHttp.get<unknown>(`${SESSION_PATH}/csrf`);
    return unwrapCsrf(data);
  } catch (error) {
    if (statusOf(error) === 401) return null;
    throw error;
  }
}

/** Password login. Stores the CSRF value in memory only; no cookie is readable. */
export async function bffLogin(email: string, password: string): Promise<BffPrincipal> {
  const { data } = await bffHttp.post<unknown>(`${SESSION_PATH}/login`, { email, password });
  const next = adopt(data);
  announceChange();
  return next;
}

/**
 * Current portal session, or null when the browser holds none. A 401 with a
 * live cookie means the provider access token expired while the BFF session
 * is still refreshable (ADR-005), so the session is rotated once.
 */
export async function bffStatus(): Promise<BffPrincipal | null> {
  try {
    const { data } = await bffHttp.get<unknown>(`${SESSION_PATH}/status`);
    return adopt(data);
  } catch (error) {
    if (statusOf(error) !== 401) throw error;
    forget();
    return (await rotate()) ? principal : null;
  }
}

/** Rotates the cookie session using its session-bound CSRF value. */
async function rotate(): Promise<boolean> {
  const current = csrfToken ?? (await readCsrf());
  if (current === null) {
    forget();
    return false;
  }
  try {
    const { data } = await bffHttp.post<unknown>(`${SESSION_PATH}/refresh`, undefined, {
      headers: { [BFF_CSRF_HEADER]: current },
    });
    adopt(data);
    announceChange();
    return true;
  } catch {
    forget();
    return false;
  }
}

/**
 * Re-reads the CSRF value bound to the current cookie session (the cookie is
 * shared by every tab). Null when the session is gone.
 */
export async function refreshBffCsrf(): Promise<string | null> {
  const fresh = await readCsrf();
  if (fresh === null) forget();
  else csrfToken = fresh;
  return fresh;
}

/** Single-flight rotation: concurrent 401s share one refresh, so none loses to another. */
export function bffRefresh(): Promise<boolean> {
  refreshInFlight ??= rotate().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/** Revokes the server session. A 401 means it is already gone, so it counts as signed out. */
export async function bffLogout(): Promise<void> {
  try {
    await bffHttp.post(`${SESSION_PATH}/logout`, undefined, {
      headers: { [BFF_CSRF_HEADER]: csrfToken ?? '' },
    });
  } catch (error) {
    if (statusOf(error) !== 401) throw error;
  } finally {
    forget();
    announceChange();
  }
}

/** One sign-in redirect per page lifetime, however many requests fail together. */
export function redirectToBffSignIn(): void {
  if (signInRequested) return;
  signInRequested = true;
  forget();
  navigateToSignIn(SIGN_IN_PATH);
}

/** Test seam: replaces the navigation side effect, nothing else. */
export function __setBffSignInNavigatorForTests(navigate: (path: string) => void): void {
  navigateToSignIn = navigate;
}

const LEGACY_SUPABASE_SESSION_KEY = /^sb-.+-auth-token/;

/** Removes a Supabase browser session persisted by the pre-BFF build. */
export function purgeLegacyProviderSession(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && LEGACY_SUPABASE_SESSION_KEY.test(key)) localStorage.removeItem(key);
    }
  } catch (error) {
    prodConsole.warn('[BFF] Could not clear a legacy provider session:', error);
  }
}

// Runs whenever the BFF transport module loads, so no browser keeps a provider
// session persisted by the pre-BFF build (ADR-005). Sibling tabs share the
// cookie, so each tab listens for session-change notices.
if (isBffWebSessionEnabled()) {
  purgeLegacyProviderSession();
  if (typeof BroadcastChannel !== 'undefined') {
    syncChannel = new BroadcastChannel(SYNC_CHANNEL);
    syncChannel.onmessage = () => {
      void syncFromSibling();
    };
  }
}
