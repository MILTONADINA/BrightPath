import { PrismaService } from '../prisma/prisma.service';

/**
 * Soft-delete a student AND cascade the soft-delete to their enrollments in one
 * transaction. Downstream roster / attendance-eligibility / active-count reads
 * filter student_enrollments.deleted_at (never students.deleted_at), so without
 * the cascade a "removed" student stays visible on class rosters, remains
 * markable present, and keeps inflating active headcounts. Tenant-scoped.
 */
export async function softDeleteStudentCascade(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const student = await tx.students.update({
      where: { id },
      data: { deleted_at: now, updated_at: now },
    });
    await tx.student_enrollments.updateMany({
      where: { student_id: id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: now, updated_at: now },
    });
    return student;
  });
}
