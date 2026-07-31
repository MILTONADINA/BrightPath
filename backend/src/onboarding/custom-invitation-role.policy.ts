import { BadRequestException } from '@nestjs/common';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';

export const CUSTOM_INVITATION_ROLE_INPUTS = [
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
] as const;

const IDENTITY_ONLY_INVITATION_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
]);

export const DOMAIN_ONBOARDING_REQUIRED =
  'This role must be provisioned through its domain onboarding endpoint';

export function normalizeCustomInvitationRole(role: string) {
  const normalized = normalizeRole(role);
  return normalized !== null && IDENTITY_ONLY_INVITATION_ROLES.has(normalized)
    ? normalized
    : null;
}

/**
 * Custom invitation acceptance creates only profile + user_roles. Roles that
 * require staff/student/guardian records must use their canonical provisioner.
 */
export function isCustomInvitationRoleSupported(role: string): boolean {
  return normalizeCustomInvitationRole(role) !== null;
}

export function assertCustomInvitationRoleSupported(role: string): void {
  if (!isCustomInvitationRoleSupported(role)) {
    throw new BadRequestException(DOMAIN_ONBOARDING_REQUIRED);
  }
}
