import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ROLE_HIERARCHY } from '../auth/app-roles';

/**
 * Comma-separated value -> Prisma string filter. `pending,processing` becomes
 * an `{ in: [...] }`, a single token stays a plain equality.
 */
export function csv(value: string): string | Prisma.StringFilter {
  return value.includes(',') ? { in: value.split(',') } : value;
}

/**
 * Build an inclusive created_at range filter from optional ISO8601 bounds.
 * The export dialog already pushes end_date to end-of-day, so both ends are
 * inclusive (gte/lte). Returns undefined when neither bound is supplied so the
 * caller can leave created_at off the where clause entirely.
 */
export function buildCreatedAtRange(
  startDate?: string,
  endDate?: string,
): Prisma.DateTimeFilter | undefined {
  const range: Prisma.DateTimeFilter = {};
  if (startDate) range.gte = new Date(startDate);
  if (endDate) {
    // created_at is @db.Timestamptz. A date-only ?end_date (e.g. "2026-03-31")
    // parses to UTC midnight; without extending to end-of-day, every payment
    // made on the final selected day is dropped (created_at > 00:00:00). Mirror
    // finance-reports.controller and cover the whole UTC day.
    const lte = new Date(endDate);
    if (!endDate.includes('T')) lte.setUTCHours(23, 59, 59, 999);
    range.lte = lte;
  }
  return range.gte || range.lte ? range : undefined;
}

/**
 * IDOR scope resolver for by-invoice payment reads. Extracted verbatim from
 * PaymentsQueryService to honour the god-files limit; behaviour is unchanged.
 *
 * Staff (any role with hierarchy level < 80) may read tenant-wide; for them
 * this returns `null` (no student restriction). Parent/student-ONLY callers
 * get back the set of student_ids they may legitimately see — their OWN
 * student row (students.profile_id == userId) plus any children linked via
 * guardians -> student_guardians. This stops a parent/student from reading
 * another family's payments by guessing invoice ids within the same tenant.
 */
export async function resolveAccessibleStudentIds(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  userRoles: string[],
): Promise<string[] | null> {
  const isEndUserOnly =
    userRoles.length > 0 &&
    userRoles.every((r) => {
      const level = ROLE_HIERARCHY[r];
      return level !== undefined && level >= 80; // parent=80, student=100
    });
  if (!isEndUserOnly) return null; // staff: no student restriction

  const [selfRows, guardianRows] = await Promise.all([
    prisma.students.findMany({
      where: { profile_id: userId, tenant_id: tenantId }, // prisma-scan-allow-unbounded: own student rows are inherently bounded (~1)
      select: { id: true },
    }),
    prisma.guardians.findMany({
      where: { user_id: userId, tenant_id: tenantId }, // prisma-scan-allow-unbounded: one user's guardian links bounded by child count
      select: { student_guardians: { select: { student_id: true } } },
    }),
  ]);

  const ids = new Set<string>();
  for (const s of selfRows) ids.add(s.id);
  for (const g of guardianRows) {
    for (const sg of g.student_guardians) {
      if (sg.student_id) ids.add(sg.student_id);
    }
  }
  return [...ids];
}
