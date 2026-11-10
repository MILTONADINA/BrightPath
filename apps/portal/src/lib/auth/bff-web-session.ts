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
let refreshInFlight: Promise<boolean> | null = null;
let signInRequested = false;
let navigateToSignIn = (path: string): void => {
  window.location.assign(path);
};

export function getBffCsrfToken(): string | null {
  return csrfToken;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// The global ResponseInterceptor wraps plain payloads as { success, data, meta }.
function unwrapSession(body: unknown): BffSessionBody {
  const candidate = isRecord(body) && 'success' in body ? body.data : body;
  if (
    isRecord(candidate) &&
    typeof candidate.csrfToken === 'string' &&
    isRecord(candidate.principal) &&
    typeof candidate.principal.userId === 'string'
  ) {
    const { principal } = candidate;
    return {
      csrfToken: candidate.csrfToken,
      principal: {
        userId: String(principal.userId),
        tenantId: typeof principal.tenantId === 'string' ? principal.tenantId : null,
        role: typeof principal.role === 'string' ? principal.role : '',
        mustChangePassword: principal.mustChangePassword === true,
      },
    };
  }
  throw new Error('Malformed portal session response');
}

function adopt(body: unknown): BffPrincipal {
  const session = unwrapSession(body);
  csrfToken = session.csrfToken;
  return session.principal;
}

function statusOf(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

/** Password login. Stores the CSRF value in memory only; no cookie is readable. */
export async function bffLogin(email: string, password: string): Promise<BffPrincipal> {
  const { data } = await bffHttp.post<unknown>(`${SESSION_PATH}/login`, { email, password });
  return adopt(data);
}

/** Current portal session, or null when the browser holds none. */
export async function bffStatus(): Promise<BffPrincipal | null> {
  try {
    const { data } = await bffHttp.get<unknown>(`${SESSION_PATH}/status`);
    return adopt(data);
  } catch (error) {
    if (statusOf(error) === 401) {
      csrfToken = null;
      return null;
    }
    throw error;
  }
}

async function rotate(): Promise<boolean> {
  if (csrfToken === null) return false;
  try {
    const { data } = await bffHttp.post<unknown>(`${SESSION_PATH}/refresh`, undefined, {
      headers: { [BFF_CSRF_HEADER]: csrfToken },
    });
    adopt(data);
    return true;
  } catch {
    csrfToken = null;
    return false;
  }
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
    csrfToken = null;
  }
}

/** One sign-in redirect per page lifetime, however many requests fail together. */
export function redirectToBffSignIn(): void {
  if (signInRequested) return;
  signInRequested = true;
  csrfToken = null;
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
// session persisted by the pre-BFF build (ADR-005).
if (isBffWebSessionEnabled()) purgeLegacyProviderSession();
