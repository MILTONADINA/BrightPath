import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * F0745 — the AUTHORITATIVE active natural key for a core class enrolment.
 *
 * A student may hold at most ONE active (`enrolled`/legacy `active`, not
 * soft-deleted) core enrolment per (tenant, academic year). The section is NOT
 * part of that key: moving between sections of one year is the explicit
 * transfer / promotion workflow, never a second live row.
 *
 * Nothing in the LIVE database enforces this:
 *   - `@@unique([student_id, academic_year_id, term_id])` (baseline.sql:10018)
 *     never fires because every one of these routes leaves `term_id` NULL and
 *     Postgres treats NULLs as distinct;
 *   - `student_enrollments_active_unique` (migration 20260717000000) is
 *     `(student_id, class_section_id, academic_year_id)` — SECTION-scoped, so
 *     it cannot collide two different-section inserts for the same year.
 *
 * So the application read below is the only thing standing between a student
 * and two live rosters (double attendance, double reporting, double fee
 * generation). Both writer paths — single create and promotion — must key their
 * duplicate guard on (student_id, academic_year_id) through this file, exactly
 * as both bulk paths already do (enrollments-bulk.service.ts, and
 * enrollment-bulk-dedupe.ts's EnrollmentNaturalKey).
 *
 * Every read is tenant-scoped: Prisma connects as service_role and BYPASSES
 * RLS, so the explicit `tenant_id` here is the only isolation.
 */

type ActiveYearClient = Pick<Prisma.TransactionClient, 'student_enrollments'>;

/**
 * The student's live enrolment for this academic year, in ANY section, or null.
 *
 * Pass a transaction client to make the read authoritative against concurrent
 * writers; the plain PrismaService overload is the sequential guard.
 */
export function findActiveYearEnrollment(
  client: ActiveYearClient | PrismaService,
  tenantId: string,
  studentId: string,
  academicYearId: string,
  status: string | string[] = ENROLLED_STATUSES,
) {
  return client.student_enrollments.findFirst({
    where: {
      deleted_at: null,
      student_id: studentId,
      academic_year_id: academicYearId,
      status: Array.isArray(status) ? { in: status } : status,
      tenant_id: tenantId,
    },
  });
}

/**
 * The subset of `studentIds` that ALREADY hold a live enrolment in this
 * academic year, in ANY section — the batch form of the guard above, used by
 * the promotion writer to skip students it must not give a second live row.
 *
 * Bounded by the WHERE clause, deliberately NOT capped with `take`: the read is
 * already at most one row per probed student (`student_id: { in: uniqueIds }`
 * plus `distinct`). A `take` here would be a silent cap that presents an
 * already-enrolled student as free to promote — the exact failure the promotion
 * path's "no silent cap" invariant test guards against.
 */
export async function listStudentsActiveInYear(
  tx: ActiveYearClient,
  tenantId: string,
  academicYearId: string,
  studentIds: string[],
): Promise<Set<string>> {
  const uniqueIds = [...new Set(studentIds)];
  if (uniqueIds.length === 0) return new Set<string>();
  const rows = await tx.student_enrollments.findMany({
    where: {
      deleted_at: null,
      tenant_id: tenantId,
      academic_year_id: academicYearId,
      status: { in: ENROLLED_STATUSES },
      student_id: { in: uniqueIds },
    },
    // prisma-scan-allow-unbounded: at most one row per probed student
    // (`student_id: { in: uniqueIds }` + distinct). Capping it would let an
    // already-enrolled student slip past the guard.
    select: { student_id: true },
    distinct: ['student_id'],
  });
  return new Set(rows.map((row) => row.student_id));
}
