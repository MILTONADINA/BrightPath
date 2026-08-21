import { PrismaService } from '../../prisma/prisma.service';
import { isUndefinedTableError } from '../../common/pg-error.util';

/**
 * Tenant + optional studentId scope; an absent TABLE degrades to an empty list.
 * Extracted verbatim from JssAssessmentsService.getCareerInterests to keep the
 * service under the god-files line limit.
 *
 * R113-04: both queries ordered by `created_at` — a column
 * student_career_interests has never had. Its timestamp column is `recorded_at`
 * (baseline migration.sql:5890-5900), so every read raised 42703 and the
 * blanket catch turned it into an empty list: a student's recorded career
 * interests were permanently invisible AND the failure was invisible too. The
 * catch is now narrowed to a genuinely-absent relation so the next column drift
 * surfaces as a 500 instead of silently emptying the page.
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
            ORDER BY recorded_at DESC
            LIMIT 200`
      : await prisma.$queryRaw<Record<string, unknown>[]>`
            SELECT * FROM student_career_interests
            WHERE tenant_id = ${tenantId}::uuid
            ORDER BY recorded_at DESC
            LIMIT 200`;
    return rows;
  } catch (error) {
    if (!isUndefinedTableError(error)) throw error;
    return [] as unknown[];
  }
}
