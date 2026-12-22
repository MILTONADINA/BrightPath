import type { PrismaService } from '../../prisma/prisma.service';

/** The learner's school and display names; null for a missing or deleted one. */
export function liveLearner(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
) {
  return prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: {
      organization_id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
    },
  });
}
