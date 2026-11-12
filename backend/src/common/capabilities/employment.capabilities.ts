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
  'employment.appeal.review',
  'employment.case.assign',
  'employment.complaint.create',
  'employment.decision.commit',
  'employment.evidence.add',
  'employment.exit.complete',
  'employment.exit.read',
  'employment.finding.record',
  'employment.investigation.open',
  'employment.response.waive',
  'employment.restore.apply',
  'employment.safeguarding.escalate',
  'employment.transfer.record',
  'employment.transition.record',
] as const;
export type EmploymentCapability = (typeof EMPLOYMENT_CAPABILITIES)[number];

const SCHOOL_ADMINS: readonly AppRole[] = [APP_ROLES.ADMIN];

export const EMPLOYMENT_CAPABILITY_GRANTS: Readonly<
  Record<EmploymentCapability, readonly AppRole[]>
> = {
  // A capability admits the route only; FR-020 case access still needs a current,
  // conflict-checked case role (employment-case-role.guard.ts).
  'employment.appeal.review': SCHOOL_ADMINS,
  'employment.case.assign': SCHOOL_ADMINS,
  // Spec: "any staff principal". Kept on the stand-in until OWNER-GRANT-001 names the
  // staff role set; the existing intake route is not rewired by this group.
  'employment.complaint.create': SCHOOL_ADMINS,
  'employment.decision.commit': SCHOOL_ADMINS,
  'employment.evidence.add': SCHOOL_ADMINS,
  'employment.exit.complete': SCHOOL_ADMINS,
  'employment.exit.read': SCHOOL_ADMINS,
  'employment.finding.record': SCHOOL_ADMINS,
  'employment.investigation.open': SCHOOL_ADMINS,
  'employment.response.waive': SCHOOL_ADMINS,
  'employment.restore.apply': SCHOOL_ADMINS,
  // Separately granted from intake (FR-016). Recording the escalation contacts
  // nobody; the stand-in holder is the school administrator until OWNER-GRANT-001.
  'employment.safeguarding.escalate': SCHOOL_ADMINS,
  'employment.transfer.record': SCHOOL_ADMINS,
  'employment.transition.record': SCHOOL_ADMINS,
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
