import { APP_ROLES } from "@/lib/rbac-constants";

export const DOMAIN_ONBOARDING_REQUIRED =
  "This role must be provisioned through its domain onboarding endpoint";

const REDEEMABLE_INVITATION_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

/**
 * Mirrors backend custom-invitation-role.policy normalization (UX only; the
 * backend guard is authoritative and refuses with the generic failure).
 */
export function normalizeCustomInvitationRole(role: string): string | null {
  const normalized = role.toLowerCase().trim();
  const canonical =
    normalized === APP_ROLES.SCHOOL_OWNER ? APP_ROLES.OWNER : normalized;
  return REDEEMABLE_INVITATION_ROLES.has(canonical) ? canonical : null;
}
