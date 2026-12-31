/**
 * Pure evaluation of the tenant Communications-Policy toggles (the
 * CommunicationsPolicies admin page). These flags were persisted but enforced
 * nowhere; this centralises the allow/deny/approval decisions so the extended-
 * messaging handlers stay small and every rule is unit-testable.
 */
export interface CommPolicyFlags {
  parents_can_message_teachers: boolean;
  parents_can_message_principal: boolean;
  teachers_can_message_parents: boolean;
  require_mass_message_approval: boolean;
  allow_cross_department: boolean;
  principal_can_broadcast: boolean;
  hod_can_broadcast_department: boolean;
}

/** Tenant-wide / large audiences subject to the mass-message approval gate. */
export const MASS_AUDIENCES = [
  'all',
  'all_staff',
  'all_parents',
  'all_teachers',
  'all_students',
];

export type BroadcastDecision =
  { decision: 'allow' } | { decision: 'deny'; reason: string };

const lower = (roles: string[]) => roles.map((r) => String(r).toLowerCase());

/**
 * Decide whether a broadcast may dispatch or must be denied. Owners/admins/
 * school_owners bypass the per-role gates; the mass-message approval gate lets
 * approvers (those + principals) through and blocks everyone else — so a mass
 * fan-out can only be sent by an approval authority, not silently by any sender.
 */
export function evaluateBroadcastPolicy(
  flags: CommPolicyFlags,
  senderRoles: string[],
  recipientType: string,
): BroadcastDecision {
  const roles = lower(senderRoles);
  // FR-009.b: a sender with no role reaches no audience.
  if (roles.length === 0)
    return { decision: 'deny', reason: 'No role authorizes this broadcast' };
  const isTopAdmin = ['admin', 'owner', 'school_owner'].some((r) =>
    roles.includes(r),
  );
  const isApprover = isTopAdmin || roles.includes('principal');
  const reachesTenantWide =
    recipientType === 'all' || recipientType === 'all_staff';

  if (!isTopAdmin) {
    if (roles.includes('principal') && !flags.principal_can_broadcast)
      return {
        decision: 'deny',
        reason: 'Principal broadcasting is disabled by policy',
      };
    if (roles.includes('hod')) {
      if (!flags.hod_can_broadcast_department)
        return {
          decision: 'deny',
          reason: 'HOD broadcasting is disabled by policy',
        };
      if (!flags.allow_cross_department && reachesTenantWide)
        return {
          decision: 'deny',
          reason: 'Cross-department broadcasting is disabled by policy',
        };
    }
    if (
      roles.includes('teacher') &&
      (recipientType === 'all_parents' || recipientType === 'all') &&
      !flags.teachers_can_message_parents
    )
      return {
        decision: 'deny',
        reason: 'Teacher-to-parent messaging is disabled by policy',
      };
  }

  if (
    flags.require_mass_message_approval &&
    MASS_AUDIENCES.includes(recipientType) &&
    !isApprover
  )
    return {
      decision: 'deny',
      reason:
        'Mass messages require administrator approval — ask an admin to send this broadcast',
    };

  return { decision: 'allow' };
}

/** A parent may message the school only if at least one channel is enabled. */
export function evaluateParentMessagePolicy(flags: CommPolicyFlags): {
  allowed: boolean;
  reason?: string;
} {
  if (
    !flags.parents_can_message_teachers &&
    !flags.parents_can_message_principal
  )
    return {
      allowed: false,
      reason: 'Parent-to-school messaging is disabled by policy',
    };
  return { allowed: true };
}
