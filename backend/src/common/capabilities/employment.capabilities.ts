import { APP_ROLES, type AppRole } from '../../auth/app-roles';

/**
 * feature-16 (employment protected decisions) capability vocabulary.
 *
 * Each protected employment operation names the capability that authorises it
 * (API Requirements table). This table is the only place a role is mapped to a
 * capability. It is deny-by-default: an unknown capability, or one with an empty
 * entry, grants nothing. OWNER-GRANT-001 (the role-to-capability catalogue) is
 * still undecided, so every non-empty entry is a narrow STAND-IN (the school
 * administrator, matching the earlier feature-16 slices) that the owner decision
 * may replace without touching a route.
 *
 * A role grant is never case access by itself (FR-020): every service re-checks
 * the case relationship and the conflict rules at effect time.
 *
 * Self-service operations (an employee's own response, a staff safeguarding
 * report) are not role-gated: the route uses @SkipRoles and the service proves
 * the actor is the subject or a staff member of the tenant.
 */
export const EMPLOYMENT_CAPABILITIES = [
  'employment.decision.commit',
  'employment.response.waive',
  'employment.safeguarding.escalate',
  'employment.transfer.record',
] as const;
export type EmploymentCapability = (typeof EMPLOYMENT_CAPABILITIES)[number];

const SCHOOL_ADMINS: readonly AppRole[] = [APP_ROLES.ADMIN];

export const EMPLOYMENT_CAPABILITY_GRANTS: Readonly<
  Record<EmploymentCapability, readonly AppRole[]>
> = {
  'employment.decision.commit': SCHOOL_ADMINS,
  'employment.response.waive': SCHOOL_ADMINS,
  // Separately granted from intake (FR-016). Recording the escalation contacts
  // nobody; the stand-in holder is the school administrator until OWNER-GRANT-001.
  'employment.safeguarding.escalate': SCHOOL_ADMINS,
  'employment.transfer.record': SCHOOL_ADMINS,
};

/** Roles granted a capability; an unknown capability yields no role (deny). */
export function rolesForEmploymentCapability(
  capability: string,
): AppRole[] {
  const roles = (
    EMPLOYMENT_CAPABILITY_GRANTS as Record<string, readonly AppRole[]>
  )[capability];
  return roles ? [...roles] : [];
}
