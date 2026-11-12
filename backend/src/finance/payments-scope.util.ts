import { Prisma } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LEARNER_ROLES } from '../auth/role-sets';
import { tenantLocalDateInstantRange } from '../common/tenant-timezone.util';
import { utcCalendarDate } from '../common/utc-calendar-day';
import { narrowGuardianDerivedPaymentStudentIds } from '../parents/parents-live-learners.helper';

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
export async function buildCreatedAtRange(
  prisma: PrismaService,
  tenantId: string,
  startDate?: string,
  endDate?: string,
): Promise<Prisma.DateTimeFilter | undefined> {
  const range: Prisma.DateTimeFilter = {};
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
  if (startDate) {
    range.gte = dateOnly.test(startDate)
      ? (await tenantLocalDateInstantRange(prisma, tenantId, startDate)).gte
      : new Date(startDate);
  }
  if (endDate) {
    if (dateOnly.test(endDate)) {
      range.lt = (
        await tenantLocalDateInstantRange(prisma, tenantId, undefined, endDate)
      ).lt;
    } else {
      // A qualified date-time already names an exact instant. Preserve it;
      // tenant calendar conversion applies only to calendar-day inputs.
      range.lte = new Date(endDate);
    }
  }
  const lower = range.gte instanceof Date ? range.gte : undefined;
  const exclusiveUpper = range.lt instanceof Date ? range.lt : undefined;
  const inclusiveUpper = range.lte instanceof Date ? range.lte : undefined;
  if (
    lower &&
    ((exclusiveUpper && lower >= exclusiveUpper) ||
      (inclusiveUpper && lower > inclusiveUpper))
  ) {
    throw new BadRequestException('start_date must be on or before end_date');
  }
  return range.gte || range.lt || range.lte ? range : undefined;
}

/** Build a half-open UTC-date filter for the authoritative payments.payment_date. */
export function buildPaymentDateRange(
  startDate?: string,
  endDate?: string,
): Prisma.DateTimeFilter | undefined {
  if (!startDate && !endDate) return undefined;
  let gte: Date | undefined;
  let lt: Date | undefined;
  try {
    if (startDate) gte = utcCalendarDate(startDate, 'start_date');
    if (endDate) {
      const end = utcCalendarDate(endDate, 'end_date');
      end.setUTCDate(end.getUTCDate() + 1);
      lt = end;
    }
  } catch (error) {
    throw new BadRequestException(
      error instanceof Error ? error.message : 'Invalid payment date range',
    );
  }
  if (gte && lt && gte >= lt) {
    throw new BadRequestException('start_date must be on or before end_date');
  }
  return { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) };
}

/**
 * IDOR scope resolver for by-invoice payment reads. Extracted verbatim from
 * PaymentsQueryService to honour the god-files limit; behaviour is unchanged.
 *
 * Staff (any role outside LEARNER_ROLES) may read tenant-wide; for them
 * this returns `null` (no student restriction). Parent/student-ONLY callers
 * get back the set of student_ids they may legitimately see — their OWN
 * student row (students.profile_id == userId) plus any children linked via
 * guardians -> student_guardians. This stops a parent/student from reading
 * another family's payments by guessing invoice ids within the same tenant.
 */
export async function resolveAccessibleStudentIds(
  prisma: Pick<
    PrismaService,
    'students' | 'guardians' | 'learner_relationships' | 'organizations'
  >,
  userId: string,
  tenantId: string,
  userRoles: string[],
): Promise<string[] | null> {
  const isEndUserOnly =
    userRoles.length > 0 && userRoles.every((r) => LEARNER_ROLES.has(r));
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

  const guardianIds: string[] = [];
  for (const g of guardianRows) {
    for (const sg of g.student_guardians) {
      if (sg.student_id) guardianIds.push(sg.student_id);
    }
  }
  const ids = new Set<string>();
  for (const s of selfRows) ids.add(s.id);
  // FR-012: flag-gated payer-purpose narrowing of guardian-derived ids only.
  for (const id of await narrowGuardianDerivedPaymentStudentIds(
    prisma,
    tenantId,
    userId,
    guardianIds,
  ))
    ids.add(id);
  return [...ids];
}
