import type { PrismaService } from '../../prisma/prisma.service';

/**
 * The learner's school and display names; null for a missing one. A withdrawn
 * (soft-deleted) learner keeps their records, so deletion is not filtered.
 */
export function recordLearner(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
) {
  return prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: {
      organization_id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
    },
  });
}
