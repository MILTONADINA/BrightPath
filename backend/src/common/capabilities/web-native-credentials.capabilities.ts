/**
 * Feature 42 session list and revocation operations (FR-011, FR-015, FR-018,
 * US-42.5, US-42.7).
 *
 * - SELF_SESSION operations act only on the caller's own sessions, resolved
 *   from the live principal the BFF intake admitted on this request.
 * - SECURITY_ACTOR operations act on ANOTHER principal and need an explicit
 *   capability grant for exactly the target's tenant, a reason and an audit
 *   row in the same transaction (BP-SESSION-LIST-001).
 *
 * None is grantable to a role: the grant table is empty (deny-by-default;
 * OWNER-GRANT-001 undecided). Role labels, rank or wildcards never create
 * authority here.
 *
 * Release status (FIRST_SCHOOL_PORTAL_V1): revoke-all is enabled with
 * BFF_WEB_SESSION_ENABLED. List and revoke-one (BP-SESSION-LIST-001, P3) are
 * NOT enabled; they answer RELEASE.OPERATION.DISABLED unless the explicit,
 * off-by-default switch BFF_SESSION_LIST_ENABLED=true is set.
 */
export const WEB_NATIVE_CREDENTIAL_OPERATIONS = Object.freeze({
  SESSION_LIST: 'auth.web_session.sessions.list',
  SESSION_REVOKE_ONE: 'auth.web_session.sessions.revoke_one',
  SESSION_REVOKE_ALL: 'auth.web_session.sessions.revoke_all',
  SESSION_LIST_OTHER_PRINCIPAL:
    'auth.web_session.sessions.list_other_principal',
} as const);

export type WebNativeCredentialOperation =
  (typeof WEB_NATIVE_CREDENTIAL_OPERATIONS)[keyof typeof WEB_NATIVE_CREDENTIAL_OPERATIONS];

/** Scope class of each operation (closed). */
export const WEB_NATIVE_CREDENTIAL_SCOPE: Readonly<
  Record<WebNativeCredentialOperation, 'SELF_SESSION' | 'SECURITY_ACTOR'>
> = Object.freeze({
  'auth.web_session.sessions.list': 'SELF_SESSION',
  'auth.web_session.sessions.revoke_one': 'SELF_SESSION',
  'auth.web_session.sessions.revoke_all': 'SELF_SESSION',
  'auth.web_session.sessions.list_other_principal': 'SECURITY_ACTOR',
});

/** Operations the FIRST_SCHOOL_PORTAL_V1 profile enables without the list switch. */
export const WEB_NATIVE_CREDENTIAL_V1_ENABLED: readonly WebNativeCredentialOperation[] =
  Object.freeze(['auth.web_session.sessions.revoke_all']);

/** Role grants: none (deny-by-default; OWNER-GRANT-001 undecided). */
export const WEB_NATIVE_CREDENTIAL_ROLE_GRANTS: Readonly<
  Record<string, readonly WebNativeCredentialOperation[]>
> = Object.freeze({});

/**
 * True only when a live grant names the operation for the role. With the empty
 * grant table this is always false, so a security actor can never list another
 * principal's sessions until the owner approves a grant.
 */
export function hasWebNativeCredentialGrant(
  roles: readonly string[],
  operation: WebNativeCredentialOperation,
): boolean {
  return roles.some(
    (role) =>
      Object.prototype.hasOwnProperty.call(
        WEB_NATIVE_CREDENTIAL_ROLE_GRANTS,
        role,
      ) && WEB_NATIVE_CREDENTIAL_ROLE_GRANTS[role].includes(operation),
  );
}
