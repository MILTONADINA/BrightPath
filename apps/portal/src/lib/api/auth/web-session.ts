/**
 * FR-011 (ADR-005, INV-SEC-015): the portal's ONLY credential path.
 *
 * Login, status, refresh, logout, recovery, initial setup and MFA elevation
 * are mediated by NestJS under the BFF session boundary. The browser receives
 * no provider token: only the opaque HttpOnly cookie (invisible to JS) and the
 * session-bound CSRF value, which this module keeps in memory and sends on
 * every unsafe request. No Bearer header is ever sent (see web-session-helpers).
 *
 * OAuth and passkey (O-05-1) and self-service sign-up (OWNER-IDENTITY-001) are
 * not offered: there is deliberately no function for them here.
 */
import {
  newIntentId,
  webSessionRequest,
  WebSessionError,
  type WebSessionFailure,
} from './web-session-helpers';

export { WebSessionError, newIntentId, type WebSessionFailure };
export { WEB_SESSION_MESSAGES } from './web-session-helpers';

export type WebSessionAssurance = 'aal1' | 'aal2';

/** Browser-safe principal projection (BffPrincipalDto). Carries no token. */
export interface WebSessionPrincipal {
  userId: string;
  tenantId: string | null;
  role: string;
  mustChangePassword: boolean;
  /** FR-004/FR-014: server-derived assurance of THIS session; never set by the client. */
  assurance: WebSessionAssurance;
  /** True while the server MFA policy still requires the sign-in challenge step. */
  mfaRequired: boolean;
}

interface WebSessionStatus {
  principal: WebSessionPrincipal;
  csrfToken: string;
}

export type WebSessionEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'REFRESHED';
type Listener = (event: WebSessionEvent, principal: WebSessionPrincipal | null) => void;

let principal: WebSessionPrincipal | null = null;
let csrf: string | null = null;
const listeners = new Set<Listener>();

function emit(event: WebSessionEvent): void {
  for (const l of listeners) {
    try {
      l(event, principal);
    } catch {
      /* a listener failure never alters the session state */
    }
  }
}

/** Projects ONLY the known browser-safe fields; anything else is dropped. */
function project(p: WebSessionPrincipal): WebSessionPrincipal {
  return Object.freeze({
    userId: String(p.userId),
    tenantId: p.tenantId === null ? null : String(p.tenantId),
    role: String(p.role),
    mustChangePassword: p.mustChangePassword === true,
    // Only an exact 'aal2' from the server counts; anything else is aal1.
    assurance: p.assurance === 'aal2' ? 'aal2' : 'aal1',
    mfaRequired: p.mfaRequired === true,
  });
}

function accept(status: WebSessionStatus, event: WebSessionEvent): WebSessionPrincipal {
  if (!status?.principal || typeof status.csrfToken !== 'string') {
    throw new WebSessionError('unavailable', 0);
  }
  principal = project(status.principal);
  csrf = status.csrfToken;
  emit(event);
  return principal;
}

function forget(): void {
  const had = principal !== null;
  principal = null;
  csrf = null;
  if (had) emit('SIGNED_OUT');
}

/** Subscribe to session transitions; returns the unsubscribe function. */
export function onWebSessionChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function currentWebSessionPrincipal(): WebSessionPrincipal | null {
  return principal;
}

/** Session-bound CSRF value for unsafe requests made by other portal clients. */
export function currentCsrfToken(): string | null {
  return csrf;
}

export async function webSessionLogin(email: string, password: string): Promise<WebSessionPrincipal> {
  // Credentials go to NestJS exactly as typed: no trim, no normalisation.
  const status = await webSessionRequest<WebSessionStatus>({
    method: 'POST',
    path: '/auth/web-session/login',
    body: { email, password },
    csrf: null,
  });
  return accept(status, 'SIGNED_IN');
}

/** Restores the session on load; null when there is no live portal session. */
export async function webSessionStatus(): Promise<WebSessionPrincipal | null> {
  try {
    const status = await webSessionRequest<WebSessionStatus>({
      method: 'GET',
      path: '/auth/web-session/status',
      csrf: null,
    });
    const first = principal === null;
    return accept(status, first ? 'SIGNED_IN' : 'REFRESHED');
  } catch (error) {
    if (error instanceof WebSessionError && error.failure === 'denied') {
      forget();
      return null;
    }
    throw error;
  }
}

export async function webSessionRefresh(): Promise<WebSessionPrincipal | null> {
  try {
    const status = await webSessionRequest<WebSessionStatus>({
      method: 'POST',
      path: '/auth/web-session/refresh',
      csrf,
    });
    return accept(status, 'REFRESHED');
  } catch (error) {
    if (error instanceof WebSessionError && error.failure === 'denied') {
      forget();
      return null;
    }
    throw error;
  }
}

export async function webSessionLogout(): Promise<void> {
  try {
    await webSessionRequest<void>({ method: 'POST', path: '/auth/web-session/logout', csrf });
  } finally {
    // The server revokes and clears the cookie; JS forgets its CSRF value either way.
    forget();
  }
}

/** Identity-opaque: the same 202 whether or not the mailbox has an account. */
export async function requestRecovery(email: string): Promise<void> {
  await webSessionRequest<unknown>({ method: 'POST', path: '/auth/recovery/request', body: { email }, csrf });
}

export async function completeLink(
  purpose: 'recovery' | 'setup',
  token: string,
  newPassword: string,
  intentId: string,
): Promise<{ reauthenticationRequired: boolean }> {
  const path = purpose === 'recovery' ? '/auth/recovery/complete' : '/auth/setup/complete';
  const result = await webSessionRequest<{ reauthentication_required?: boolean }>({
    method: 'POST',
    path,
    body: { token, new_password: newPassword, intent_id: intentId },
    csrf,
    idempotencyKey: intentId,
  });
  return { reauthenticationRequired: result?.reauthentication_required !== false };
}

export interface MfaEnrolment {
  factor_id: string;
  otpauth_uri: string;
}

/** One provider factor as listed for the sign-in step: no secret, no URI. */
export interface MfaFactorSummary {
  factor_id: string;
  friendly_name: string | null;
  verified: boolean;
}

/** Keeps only the three browser-safe fields of each listed factor. */
function projectFactors(body: { factors?: unknown } | null | undefined): MfaFactorSummary[] {
  const raw = body?.factors;
  const list = Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : [];
  return list.slice(0, 10).map((f) => ({
    factor_id: String(f.factor_id),
    friendly_name: typeof f.friendly_name === 'string' ? f.friendly_name : null,
    verified: f.verified === true,
  }));
}

function mfa<T>(action: 'enroll' | 'challenge' | 'replace' | 'remove', body: Record<string, unknown>, intentId: string) {
  return webSessionRequest<T>({
    method: 'POST',
    path: `/auth/mfa/${action}`,
    body: { ...body, intent_id: intentId },
    csrf,
    idempotencyKey: intentId,
  });
}

export const webSessionMfa = {
  /** Read-only list of the caller's provider factors (GET, no CSRF needed). */
  factors: async (): Promise<MfaFactorSummary[]> =>
    projectFactors(
      await webSessionRequest<{ factors?: unknown }>({ method: 'GET', path: '/auth/mfa/factors', csrf: null }),
    ),
  enroll: (friendlyName: string, intentId = newIntentId()) =>
    mfa<MfaEnrolment>('enroll', { factor_type: 'totp', friendly_name: friendlyName }, intentId),
  challenge: (factorId: string, code: string, intentId = newIntentId()) =>
    mfa<{ status: string }>('challenge', { factor_id: factorId, code }, intentId),
  replace: (factorId: string, replacementFactorId: string, intentId = newIntentId()) =>
    mfa<{ status: string }>('replace', { factor_id: factorId, replacement_factor_id: replacementFactorId }, intentId),
  remove: (factorId: string, intentId = newIntentId()) =>
    mfa<{ status: string }>('remove', { factor_id: factorId }, intentId),
};

/** Test seam only: resets the in-memory session state. */
export function __resetWebSessionForTests(): void {
  principal = null;
  csrf = null;
  listeners.clear();
}
