import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type GradeCountClient = Pick<Prisma.TransactionClient, 'grades'>;

/**
 * F-003 guard: an assessment must NOT be hard-deleted while it still has any
 * grades attached — the grades→assessments FK is ON DELETE CASCADE, so a
 * delete would silently destroy every grades row for the assessment, INCLUDING
 * verified/locked grades and soft-deleted (tombstoned) history. This counts
 * ALL grades (no `deleted_at` filter on purpose) so tombstones are protected
 * too. Tenant-scoped. Throws BadRequestException if any grade exists.
 */
export async function assertAssessmentHasNoGrades(
  prisma: GradeCountClient,
  assessmentId: string,
  tenantId: string,
): Promise<void> {
  const gradesCount = await prisma.grades.count({
    // Intentionally NO deleted_at filter: tombstoned grade history would also
    // be cascade-erased by a hard delete, so it must block the delete too.
    where: { assessment_id: assessmentId, tenant_id: tenantId },
  });
  if (gradesCount > 0) {
    throw new BadRequestException(
      `Cannot delete assessment with ${gradesCount} grade record(s). ` +
        `Delete or reassign the grades first.`,
    );
  }
}

/** Lock, check every grade (including tombstones), and delete as one unit. */
export async function deleteAssessmentWithoutGrades(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  notFound: () => Error,
) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.assessments
      WHERE id = ${assessmentId}::uuid AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
    if (locked.length === 0) throw notFound();

    await assertAssessmentHasNoGrades(tx, assessmentId, tenantId);
    return tx.assessments.deleteMany({
      where: { id: assessmentId, tenant_id: tenantId },
    });
  });
}
