import { readCompleteSet } from '../common/complete-read.helper';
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
 * FR-020: an idempotent replay returns a protected record only to an actor who
 * still holds the case role now; a revoked role gets no record back on retry.
 */
export async function requireReplayCaseRole(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  complaintId: string | null,
  actorUserId: string,
  role: EmploymentCaseRole,
): Promise<void> {
  if (!complaintId) return;
  await requireComplaintCaseRole(
    tx,
    tenantId,
    organizationId,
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
  // An appeal records only the appealed transition, and a transition does not
  // name the decision or complaint behind it. Until that link exists the
  // reviewer must hold appeal_reviewer on EVERY complaint behind this staff
  // member's decisions; picking one (e.g. the newest) would let a reviewer of
  // complaint B resolve an appeal that concerns complaint A.
  const decisions = await readCompleteSet(
    'employment decisions linked to a complaint',
    (take, cursorId) =>
      tx.employment_decisions.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          staff_id: staffId,
          complaint_id: { not: null },
        },
        select: { id: true, complaint_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId === null ? {} : { cursor: { id: cursorId }, skip: 1 }),
      }),
    { pageSize: 500, ceiling: 10_000 },
  );
  const linked = [
    ...new Set(decisions.map((d) => d.complaint_id as string)),
  ].map((complaint_id) => ({ complaint_id }));
  for (const { complaint_id } of linked) {
    if (!complaint_id) continue;
    await requireComplaintCaseRole(
      tx,
      tenantId,
      organizationId,
      complaint_id,
      actorUserId,
      'appeal_reviewer',
    );
  }
}
