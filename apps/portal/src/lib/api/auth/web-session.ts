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

export {
  onWebSessionChange, currentWebSessionPrincipal, currentCsrfToken,
  webSessionLogin, webSessionStatus, webSessionRefresh, webSessionLogout,
  __resetWebSessionForTests,
} from './web-session-core';
import { currentCsrfToken } from './web-session-core';
/** Identity-opaque: the same 202 whether or not the mailbox has an account. */
export async function requestRecovery(email: string): Promise<void> {
  await webSessionRequest<unknown>({ method: 'POST', path: '/auth/recovery/request', body: { email }, csrf: currentCsrfToken() });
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
    csrf: currentCsrfToken(),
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
    csrf: currentCsrfToken(),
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
