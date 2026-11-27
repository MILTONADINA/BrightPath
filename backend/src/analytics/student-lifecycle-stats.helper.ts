import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * Student intake / attrition figures for the Analytics → Students tab.
 *
 * The tab rendered four literals typed into the JSX — "850" total students,
 * "+12 from last month", "23" new enrolments, "5" withdrawals, "94.2%"
 * graduation rate — while the real overview it had already fetched was
 * destructured away and discarded. Every school on the platform saw the same
 * invented intake on its own dashboard.
 *
 * `totalStudents` already existed on the overview; these are the other three,
 * computed from columns the students table actually has:
 * `enrollment_date @db.Date`, `withdrawal_date @db.Date` and
 * `graduation_date @db.Date`.
 *
 * CALENDAR BOUNDARIES. All three are `@db.Date` — UTC-midnight calendar days —
 * so the month boundary is derived from the TENANT's local date, not the
 * server instant. A Nairobi school's "this month" starts at 00:00 EAT; using
 * `new Date()` would move the first and last day of the month for every tenant
 * east or west of UTC.
 */
export interface StudentLifecycleStats {
  /** Students whose enrolment date falls in the current tenant-local month. */
  newEnrollments: number;
  /** Students whose withdrawal date falls in the current tenant-local month. */
  withdrawals: number;
  /**
   * Completions over the trailing 12 months: graduated / (graduated + withdrawn).
   * `null` — not 0 and not a placeholder — when nobody has left in that window,
   * because "no cohort has completed yet" is not "a 0% graduation rate".
   */
  graduationRate: number | null;
  /** Size of that denominator, so the UI can say what the rate is OF. */
  completedCohort: number;
}

function startOfMonthUtc(localDay: string): Date {
  // localDay is YYYY-MM-DD in the tenant's zone.
  const [year, month] = localDay.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
}

function monthsBefore(from: Date, months: number): Date {
  return new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - months, 1, 0, 0, 0, 0),
  );
}

export async function studentLifecycleStats(
  prisma: PrismaService,
  tenantId: string,
  at: Date = new Date(),
  organizationId: string | string[] | null = null,
): Promise<StudentLifecycleStats> {
  const localDay = await resolveTenantLocalDate(prisma, tenantId, at);
  const monthStart = startOfMonthUtc(localDay);
  const yearStart = monthsBefore(monthStart, 12);
  // CLOSED interval. Nothing stops a future enrolment/withdrawal/graduation
  // date being recorded — create-student.dto.ts validates the format only, and
  // the portal's date input carries no `max` — so a `{ gte }` with no upper
  // bound counts next term's admissions in THIS month's intake, and counts
  // them again every month until they arrive.
  const nextMonthStart = monthsBefore(monthStart, -1);
  const organizationWhere = Array.isArray(organizationId)
    ? { organization_id: { in: organizationId } }
    : organizationId
      ? { organization_id: organizationId }
      : {};

  const [newEnrollments, withdrawals, graduated, left] = await Promise.all([
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...organizationWhere,
        deleted_at: null,
        enrollment_date: { gte: monthStart, lt: nextMonthStart },
      },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...organizationWhere,
        deleted_at: null,
        withdrawal_date: { gte: monthStart, lt: nextMonthStart },
      },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...organizationWhere,
        deleted_at: null,
        graduation_date: { gte: yearStart, lt: nextMonthStart },
      },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...organizationWhere,
        deleted_at: null,
        withdrawal_date: { gte: yearStart, lt: nextMonthStart },
      },
    }),
  ]);

  const completedCohort = graduated + left;
  return {
    newEnrollments,
    withdrawals,
    graduationRate:
      completedCohort > 0
        ? Math.round((graduated / completedCohort) * 1000) / 10
        : null,
    completedCohort,
  };
}
