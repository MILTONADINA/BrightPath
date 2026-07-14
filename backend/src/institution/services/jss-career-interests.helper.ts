import { PrismaService } from '../../prisma/prisma.service';

/**
 * Tenant + optional studentId scope; absent table degrades to empty list.
 * Extracted verbatim from JssAssessmentsService.getCareerInterests to keep the
 * service under the god-files line limit. Behavior is identical.
 */
export async function fetchCareerInterests(
  prisma: PrismaService,
  tenantId: string,
  studentId?: string,
) {
  try {
    const rows = studentId
      ? await prisma.$queryRaw<Record<string, unknown>[]>`
            SELECT * FROM student_career_interests
            WHERE tenant_id = ${tenantId}::uuid
              AND student_id = ${studentId}::uuid
            ORDER BY created_at DESC
            LIMIT 200`
      : await prisma.$queryRaw<Record<string, unknown>[]>`
            SELECT * FROM student_career_interests
            WHERE tenant_id = ${tenantId}::uuid
            ORDER BY created_at DESC
            LIMIT 200`;
    return rows;
  } catch {
    return [] as unknown[];
  }
}
