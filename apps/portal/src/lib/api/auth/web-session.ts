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
  /** ADR-007 §7 opaque per-account subject reference, from the status read. */
  subjectReference: string;
}

export {
  onWebSessionChange, currentWebSessionPrincipal, currentCsrfToken, currentSignInGeneration, webSessionSignInSettled,
  currentSessionHolderId,
  webSessionLogin, webSessionStatus, webSessionRefresh, webSessionLogout,
  __resetWebSessionForTests,
} from './web-session-core';
import { currentCsrfToken } from './web-session-core';
import { getBffSessionClient } from '@/lib/web-session/bff-session-client';
import { retryOnceWhenThrottled } from '../throttle-retry';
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

const FACTOR_REF = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Projects the cookie-session factor list (GET /auth/web-session/mfa/factors:
 * the caller's own ACTIVE factor references only, no name, secret or URI)
 * into the sign-in step's shape. Anything that is not a UUID reference is
 * dropped (INV-SEC-075).
 */
function projectFactors(body: unknown): MfaFactorSummary[] {
  const list = Array.isArray(body) ? (body as Array<Record<string, unknown>>) : [];
  return list
    .map((f) => (f && typeof f.factor_ref === 'string' ? f.factor_ref : ''))
    .filter((ref) => FACTOR_REF.test(ref))
    .slice(0, 10)
    .map((ref) => ({ factor_id: ref, friendly_name: null, verified: true }));
}

/**
 * INV-SEC-275: the native `/auth/mfa/*` routes admit only the Bearer channel and
 * refuse the portal session with 403 AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED. The
 * portal therefore never sends replace or remove there: it answers locally,
 * with that code and no request, so every caller reads "not available". The
 * portal's replacement ceremony is `/auth/web-session/mfa/replace`
 * (bff-ceremonies-client `replaceMfaFactor`, BffMfaSettingsPanel); there is no
 * web-session remove ceremony.
 */
export const NATIVE_MFA_CHANNEL_REFUSED = 'AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED';

function nativeMfaRefused(): Promise<never> {
  return Promise.reject(Object.assign(new WebSessionError('disabled', 0), { code: NATIVE_MFA_CHANNEL_REFUSED }));
}

export const webSessionMfa = {
  /** Read-only list of the caller's provider factors (GET, no CSRF needed). */
  // Sign-in (INV-SEC-075): the cookie-session MFA routes, reachable before the
  // second factor. /auth/mfa/* is the native bearer ceremony and is not
  // admitted for the portal.
  // A read: one short-window 429 is retried after the stated wait instead of
  // leaving the sign-in step on "unavailable" (list A run 071846).
  factors: async (): Promise<MfaFactorSummary[]> =>
    projectFactors(
      await retryOnceWhenThrottled(() =>
        webSessionRequest<unknown>({ method: 'GET', path: '/auth/web-session/mfa/factors', csrf: null }),
      ),
    ),
  enroll: (_friendlyName: string, intentId = newIntentId()) =>
    webSessionRequest<{ factor_ref: string; otpauth_uri: string }>({
      method: 'POST',
      path: '/auth/web-session/mfa/enroll',
      body: { intent_id: intentId },
      csrf: currentCsrfToken(),
      idempotencyKey: intentId,
    }).then(({ factor_ref, otpauth_uri }): MfaEnrolment => ({ factor_id: factor_ref, otpauth_uri })),
  challenge: (factorId: string, code: string) =>
    webSessionRequest<{ status: string }>({
      method: 'POST',
      path: '/auth/web-session/mfa/challenge',
      body: { factor_ref: factorId, code },
      csrf: currentCsrfToken(),
    }),
  // INV-SEC-275: refused locally; see NATIVE_MFA_CHANNEL_REFUSED.
  replace: (_factorId: string, _replacementFactorId: string, _intentId?: string): Promise<{ status: string }> =>
    nativeMfaRefused(),
  verify: async (factorId: string, code: string, fetchImpl?: typeof fetch) => {
    const result = await webSessionRequest<{ status: string; sessions_revoked: boolean; csrfToken?: string }>({
      method: 'POST',
      path: '/auth/web-session/mfa/verify',
      body: { factor_ref: factorId, code },
      csrf: currentCsrfToken(),
      fetchImpl,
    });
    // The session client owns principal/proof adoption after handle rotation.
    await getBffSessionClient().reconcileMfaVerification(result.sessions_revoked, result.csrfToken);
    return { ...result, reauthentication_required: result.sessions_revoked };
  },
  remove: (_factorId: string, _intentId?: string): Promise<{ status: string }> => nativeMfaRefused(),
};
