/**
 * INV-SEC-030: the routes a portal COOKIE principal must not reach.
 *
 * Each plants a credential or a persistent second factor that script running
 * in the portal origin could otherwise establish (a new passkey, an MFA
 * enrolment change, an impersonation token, a new password with no proof of the
 * old one). Until the owner approves a ceremony for the web session
 * (OWNER-IDENTITY-001) they stay refused for the cookie principal ONLY: the
 * request is denied after cookie validation and before any read or effect,
 * native Bearer clients are untouched, and the portal answers the stable code
 * with a clear unavailable state.
 *
 * One reviewable table instead of scattered decorators: the controllers stay
 * under their size caps, and an inventory test proves every entry still names a
 * real route in the published OpenAPI document (a rename cannot silently lift
 * a refusal) and that the verification routes are NOT listed.
 */
export const WEB_SESSION_REFUSED_CODE = 'WEB_SESSION_CEREMONY_UNAVAILABLE';

export type WebSessionRefusalReason =
  | 'impersonation'
  | 'passkey_registration'
  | 'mfa_enrolment'
  | 'superseded_password_change';

export interface WebSessionRefusedRoute {
  method: 'POST' | 'DELETE';
  /** The controller path joined with the handler path, without any global prefix. */
  path: string;
  reason: WebSessionRefusalReason;
}

export const WEB_SESSION_REFUSED_ROUTES: readonly WebSessionRefusedRoute[] =
  Object.freeze(
    (
      [
        ['POST', 'users/me/password-changed', 'superseded_password_change'],
        ['POST', 'auth/impersonation/start', 'impersonation'],
        ['POST', 'auth/impersonation/:sessionId/end', 'impersonation'],
        ['POST', 'auth/impersonation/:sessionId/log-action', 'impersonation'],
        ['POST', 'auth/passkeys/registration/options', 'passkey_registration'],
        ['POST', 'auth/passkeys/registration/verify', 'passkey_registration'],
        ['POST', 'security/2fa/enable', 'mfa_enrolment'],
        ['POST', 'security/2fa/regenerate-backup-codes', 'mfa_enrolment'],
        ['POST', 'security/2fa/disable', 'mfa_enrolment'],
        ['POST', 'security/mfa/:userId/enable', 'mfa_enrolment'],
        [
          'POST',
          'security/mfa/:userId/backup-codes/regenerate',
          'mfa_enrolment',
        ],
        ['POST', 'security/mfa/:userId/disable', 'mfa_enrolment'],
        ['POST', 'security/mfa/methods/:mfaId/verify', 'mfa_enrolment'],
        ['DELETE', 'security/mfa/methods/:mfaId', 'mfa_enrolment'],
      ] as const
    ).map(([method, path, reason]) => Object.freeze({ method, path, reason })),
  );

function normalize(path: string): string {
  return path.replace(/^\/+|\/+$/g, '');
}

/** The refusal covering this request, if any. `routePath` is Express's matched route pattern. */
export function webSessionRefusal(
  method: string,
  routePath: unknown,
): WebSessionRefusedRoute | undefined {
  if (typeof routePath !== 'string') return undefined;
  const path = normalize(routePath);
  return WEB_SESSION_REFUSED_ROUTES.find(
    (entry) =>
      entry.method === method.toUpperCase() &&
      (path === entry.path || path.endsWith(`/${entry.path}`)),
  );
}
