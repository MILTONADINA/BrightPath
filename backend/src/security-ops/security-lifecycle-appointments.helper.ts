/**
 * Feature 33 FR-016: the appointment source is the school's named approvers. A
 * nomination one administrator made of another person IS the appointment; no
 * answer is inferred from a role, and a nomination with no end date is none.
 */
import type { ApproverFamily } from '../approver-grants/approver-families';
import type { ApproverNomination } from '../approver-grants/approver-nomination.helper';
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import type {
  SecurityLifecycleAuthoritySource,
  SecurityLifecycleOperation,
} from './security-governed-lifecycle.helper';

type LifecycleFamily = Extract<
  ApproverFamily,
  'security.work_order_types' | 'security.facility_safety'
>;

function familyOf(operation: string): LifecycleFamily | null {
  if (operation === 'facility.workorder_type.publish')
    return 'security.work_order_types';
  if (operation === 'facility.workorder.safety.record')
    return 'security.facility_safety';
  return null;
}

export function lifecycleAppointmentsFrom(
  named: NamedApproverService,
  nomination: ApproverNomination,
): SecurityLifecycleAuthoritySource {
  return {
    // Only chooses which refusal is worded; it never admits anyone.
    hasNamedApprover: async (schoolId, operation, personId, tx) => {
      const family = familyOf(operation);
      if (!family || !personId) return true;
      return (
        (await named.decision(schoolId, family, personId, tx)) !==
        'APPROVER_NOT_NAMED_YET'
      );
    },
    resolve: async (tx, actor, operation: SecurityLifecycleOperation) => {
      const family = familyOf(operation);
      if (!family) return null;
      const { grant } = await nomination.schoolNamedApprover(
        tx,
        {
          tenantId: actor.tenantId,
          organizationId: actor.schoolId,
          family,
          personId: actor.userId,
        },
        tx,
      );
      if (!grant?.effective_to || !grant.granted_by) return null;
      return {
        tenantId: actor.tenantId,
        schoolId: actor.schoolId,
        principalId: actor.userId,
        operation,
        appointedBy: grant.granted_by,
        authorityReference: `access_grant:${grant.id}`,
        effectiveFrom: grant.effective_from,
        effectiveTo: grant.effective_to,
      };
    },
  };
}
