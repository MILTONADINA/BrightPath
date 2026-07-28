import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ENROLLED_STATUSES } from './enrollment-status';

/**
 * Soft-delete a student AND cascade to every "active membership" that would
 * otherwise resurface the withdrawn student, in one transaction. Downstream
 * roster / attendance-eligibility / active-count reads filter the membership
 * rows (not students.deleted_at), so without the cascade a "removed" student
 * stays visible, remains markable present, keeps inflating headcounts, and —
 * for boarding — keeps occupying a bed that can never be reallocated. Cascades:
 *  - student_enrollments      → soft-delete (deleted_at)
 *  - bed_allocations          → vacate (no deleted_at column: status/deallocation)
 *  - transport_assignments    → deactivate (no deleted_at column: is_active/end)
 * Tenant-scoped.
 */
export async function softDeleteStudentCascade(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  const now = new Date();
  // @db.Date columns (deallocation_date / end_date) — use the tenant-local
  // calendar day, not the current instant (avoids the UTC+ off-by-one).
  const localDay = await startOfTenantLocalDay(prisma, tenantId);
  return prisma.$transaction(async (tx) => {
    const student = await tx.students.update({
      where: { id },
      data: { deleted_at: now, updated_at: now },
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
    // R67: release the student's active boarding bed. bed_allocations has no
    // deleted_at and onDelete:Cascade never fires on a soft-delete, so an
    // occupied bed would stay occupied forever — blocking reallocation
    // (allocateBed's capacity count) and inflating boarding occupancy stats.
    await tx.bed_allocations.updateMany({
      where: { student_id: id, tenant_id: tenantId, status: 'occupied' },
      data: { status: 'vacated', deallocation_date: localDay, updated_at: now },
    });
    // R67: deactivate the student's transport assignments so route rosters and
    // passenger counts stop resurfacing the withdrawn student (no deleted_at).
    await tx.transport_assignments.updateMany({
      where: { student_id: id, tenant_id: tenantId, is_active: true },
      data: { is_active: false, end_date: localDay, updated_at: now },
    });
    return student;
  });
}
