import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { gradeAtSchools } from './grade-row-school.helper';

/**
 * F0870 — the pending-grade verification queue was read as
 *
 *   orderBy: { created_at: 'desc' }, take: 100
 *
 * with no cursor and no completeness metadata. Two things went wrong once a
 * department accumulated more than one page of unverified grades:
 *
 *  1. STARVATION. Newest-first + a hard cap means every new grade pushes an
 *     older one off the only page anybody can fetch. In a tenant where grades
 *     arrive at least as fast as they are verified, the OLDEST pending grades —
 *     precisely the ones overdue for verification — are never shown again and
 *     stay unverified indefinitely. A verification queue must drain FIFO, so the
 *     order is oldest-first: verifying a page removes those rows from the
 *     pending set (`verified_at` is stamped) and the next-oldest page surfaces.
 *  2. UNREACHABILITY. Nothing could ask for the rows past the cap. Keyset
 *     pagination on (created_at, id) now makes the full set reachable.
 *
 * The page size stays clamped to PENDING_GRADES_PAGE_SIZE — an unbounded read of
 * a grade table with student PII joined in is not an acceptable alternative.
 */
export const PENDING_GRADES_PAGE_SIZE = 100;

export interface PendingGradesPage {
  /** id of the last row of the previous page (keyset cursor). */
  cursor?: string;
  /** Rows to return; clamped to 1..PENDING_GRADES_PAGE_SIZE. */
  limit?: number;
}

/** Shared include shape for pending-grade reads (student identity + subject). */
export function pendingGradesInclude(): Prisma.gradesInclude {
  return {
    students: {
      select: {
        admission_number: true,
        profiles: { select: { full_name: true } },
      },
    },
    subjects: { select: { name: true, code: true } },
  };
}

export function pendingGradesTake(page?: PendingGradesPage): number {
  const requested = page?.limit ?? PENDING_GRADES_PAGE_SIZE;
  if (!Number.isFinite(requested)) return PENDING_GRADES_PAGE_SIZE;
  return Math.min(Math.max(Math.trunc(requested), 1), PENDING_GRADES_PAGE_SIZE);
}

/**
 * One page of the pending-grade queue. `where` is supplied by the caller and
 * always carries tenant_id — Prisma runs as service_role and bypasses RLS, so
 * the cursor never widens scope: it only moves the offset inside that WHERE.
 */
export function findPendingGradesPage(
  prisma: PrismaService,
  where: Prisma.gradesWhereInput,
  page?: PendingGradesPage,
) {
  return prisma.grades.findMany({
    where,
    include: pendingGradesInclude(),
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: pendingGradesTake(page),
    ...callerCursorArgs(page?.cursor, ['verified_at']),
  });
}

/**
 * The unverified grades a department's statistics count: its own school's
 * marks only (Feature 30 FR-073).
 */
export function unverifiedOfDepartment(
  tenantId: string,
  departmentId: string,
  department: { organization_id?: string | null },
): Prisma.gradesWhereInput {
  return {
    deleted_at: null,
    tenant_id: tenantId,
    verified_at: null,
    subjects: { is: { department_id: departmentId } },
    AND: [
      gradeAtSchools(
        department.organization_id ? [department.organization_id] : [],
      ),
    ],
  };
}
