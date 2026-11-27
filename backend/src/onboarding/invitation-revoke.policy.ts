import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertCanGrantRole } from './invitation-role-ceiling';

/**
 * Feature 96 invitation revocation policy (BP-INVITATION-REVOKE-001).
 *
 * FR-012: staff-only scope. Guardian and student invitations are not in
 * release 1 (BP-GUARDIAN-LINK-001 disabled), so revocation refuses any
 * invitation whose class is not enabled in the active profile.
 * FR-007 / FR-011: a school administrator revokes only staff invitations they
 * could themselves issue (delegation ceiling), never an administrator or
 * operator invitation; the platform operator revokes administrator
 * invitations only (OWNER-INVITE-001: the operator invites only
 * administrators).
 */
export type InvitationClass =
  | 'staff'
  | 'administrator'
  | 'operator'
  | 'guardian'
  | 'student';

/** FIRST_SCHOOL_PORTAL_V1: staff-only; administrator invitations by operator. */
export const ENABLED_INVITATION_CLASSES: ReadonlySet<InvitationClass> = new Set([
  'staff',
  'administrator',
]);

const OPERATOR_ROLES = new Set<string>([
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.VENDOR,
]);

const ADMINISTRATOR_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
]);

/** Roles that hold the school-administrator revoke capability. */
export const SCHOOL_REVOKER_ROLES: readonly string[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
];

export function classifyInvitationRole(role: string): InvitationClass {
  const normalized = normalizeRole(role) ?? role.toLowerCase().trim();
  if (normalized === APP_ROLES.PARENT) return 'guardian';
  if (normalized === APP_ROLES.STUDENT) return 'student';
  if (OPERATOR_ROLES.has(normalized)) return 'operator';
  if (ADMINISTRATOR_ROLES.has(normalized)) return 'administrator';
  return 'staff';
}

/** The single generic refusal: never says which rule refused (FR-008). */
export function notRevocable(): DomainException {
  return new DomainException(
    ErrorCode.INVITATION_NOT_REVOCABLE,
    'This invitation can no longer be revoked',
  );
}

/**
 * Throws the generic NOT_REVOCABLE refusal unless `actorRoles` (effective in
 * the invitation's school) may revoke an invitation granting `invitedRole`.
 */
export function assertMayRevokeInvitation(
  actorRoles: readonly string[],
  invitedRole: string,
): void {
  const invitationClass = classifyInvitationRole(invitedRole);
  if (!ENABLED_INVITATION_CLASSES.has(invitationClass)) throw notRevocable();
  const normalized = actorRoles.map((r) => normalizeRole(r) ?? r);
  const isOperator = normalized.includes(APP_ROLES.PLATFORM_ADMIN);
  if (invitationClass === 'administrator') {
    if (!isOperator) throw notRevocable();
    return;
  }
  // Staff invitation: school administrator within their delegation ceiling.
  // The operator holds no school-content capability.
  const schoolRoles = normalized.filter((r) => SCHOOL_REVOKER_ROLES.includes(r));
  if (schoolRoles.length === 0) throw notRevocable();
  try {
    assertCanGrantRole(schoolRoles, invitedRole);
  } catch {
    throw notRevocable();
  }
}
