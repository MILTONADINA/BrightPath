import { requireCurrentCaseRole } from './employment-case-role.guard';
import type { Tx } from './employment-appeal.helper';
import type { EmploymentCaseRole } from './employment-case-role.rules';

/**
 * FR-020: a protected complaint case admits the actor only with a current,
 * conflict-checked case role. Called inside the effect transaction.
 */
export function requireComplaintCaseRole(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  complaintId: string,
  actorUserId: string,
  role: EmploymentCaseRole,
) {
  return requireCurrentCaseRole(
    tx,
    { tenantId, organizationId },
    complaintId,
    actorUserId,
    role,
  );
}

/**
 * An appeal is a protected case only when an employment decision already linked
 * this staff member to a complaint. Other appeals stay on the independent-reviewer
 * rule. A linked complaint with no current appeal_reviewer role is denied.
 */
export async function requireAppealReviewerWhenCaseLinked(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  staffId: string,
  actorUserId: string,
): Promise<void> {
  const linked = await tx.employment_decisions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      staff_id: staffId,
      complaint_id: { not: null },
    },
    select: { complaint_id: true },
    orderBy: { created_at: 'desc' },
  });
  if (!linked?.complaint_id) return;
  await requireComplaintCaseRole(
    tx,
    tenantId,
    organizationId,
    linked.complaint_id,
    actorUserId,
    'appeal_reviewer',
  );
}
