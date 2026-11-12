import {
  JoinableDbClient,
  withJoinedTransaction,
} from '../common/joined-transaction.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ENROLLED_STATUSES } from './enrollment-status';
import { releaseStudentMemberships } from './student-membership-release.helper';
import { auditStudentRecordMutation } from './student-official-record-audit.helper';

/**
 * Soft-delete a student AND cascade to every "active membership" that would
 * otherwise resurface the withdrawn student, in one transaction. Downstream
 * roster / attendance-eligibility / active-count reads filter the membership
 * rows (not students.deleted_at), so without the cascade a "removed" student
 * stays visible, remains markable present, keeps inflating headcounts, and —
 * for boarding — keeps occupying a bed that can never be reallocated. Cascades:
 *  - student_enrollments      → soft-delete (deleted_at)
 *  - every other active membership → releaseStudentMemberships (bed, transport,
 *    clubs, boarding house). That list is SHARED with transitionStudentStatus:
 *    the two paths each kept their own copy and drifted, which is how the
 *    boarding-house allocation and the club roster ended up released by
 *    neither.
 * Tenant-scoped.
 */
export async function softDeleteStudentCascade(
  prisma: JoinableDbClient,
  id: string,
  tenantId: string,
  actorUserId: string | null,
) {
  const now = new Date();
  // @db.Date columns (deallocation_date / end_date) — use the tenant-local
  // calendar day, not the current instant (avoids the UTC+ off-by-one).
  const localDay = await startOfTenantLocalDay(prisma, tenantId);
  return withJoinedTransaction(prisma, async (tx) => {
    // INV-TENANCY-001: the tenant and live-row predicates travel with the
    // write. A foreign-tenant or already-deleted id matches nothing and throws.
    const student = await tx.students.update({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: now, updated_at: now },
    });
    // INV-TRUTH-036: the delete and its audit row commit or roll back together.
    await auditStudentRecordMutation(tx, {
      tenantId,
      actorUserId,
      studentId: id,
      schoolId: student.organization_id,
      action: 'DELETE',
      changes: { softDelete: true },
    });
    await tx.student_enrollments.updateMany({
      // Only the live membership is tombstoned. Completed / withdrawn /
      // transferred rows are academic history; deleting them makes the
      // student's prior placements disappear from history readers.
      where: {
        student_id: id,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
      data: { deleted_at: now, updated_at: now },
    });
    await releaseStudentMemberships(tx, {
      studentId: id,
      tenantId,
      day: localDay,
      now,
    });
    return student;
  });
}
