import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  type AttendanceSummary,
  type AttendanceDailyRow,
  type AttendanceStudentRateRow,
  assembleAttendanceSummary,
  emptyAttendanceSummary,
  shiftDate,
} from './attendance-summary.util';
import {
  effectiveMarkSql,
  REGISTER_CORRECTIONS,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
  analyticsOrganizationWhere,
} from './analytics-access-scope.helper';

export type { AttendanceSummary } from './attendance-summary.util';

/**
 * Real attendance summary backing
 * apps/portal/src/components/analytics/AttendanceAnalytics.tsx. Replaces the
 * component's fabricated hardcoded figures (92.3%, "23 absent", "15 late",
 * chronic 8, and the static Mon–Fri trend) with tenant-scoped aggregates.
 * Tenant is resolved from the caller's JWT (profiles.tenant_id), never trusted
 * from the request. Day boundaries use the tenant's local calendar date.
 */
@Injectable()
export class AttendanceSummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  async getAttendanceSummary(
    userId: string,
    context?: AnalyticsAccessContext,
  ): Promise<AttendanceSummary> {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    if (!tenantId) return emptyAttendanceSummary();

    const today = await resolveTenantLocalDate(this.prisma, tenantId);
    const yesterday = shiftDate(today, 1);
    const weekStart = shiftDate(today, 6); // trailing 7 days incl. today
    const windowStart = shiftDate(today, 13); // two 7-day windows
    const organizationFilter = context
      ? analyticsOrganizationSql(context.organizationScope, 's.organization_id')
      : Prisma.empty;

    const [totalStudents, daily, studentRates] = await Promise.all([
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
          ...(context
            ? analyticsOrganizationWhere(context.organizationScope)
            : {}),
        },
      }),
      requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
        this.prisma.$queryRaw<AttendanceDailyRow[]>(Prisma.sql`
          SELECT to_char(ar.date, 'YYYY-MM-DD') as day,
            lower(m.status) as status, COUNT(*)::int as count
          FROM attendance_entries ae
          CROSS JOIN LATERAL (SELECT ${effectiveMarkSql('ae')} AS status) AS m
          JOIN attendance_records ar ON ar.id = ae.attendance_record_id
          JOIN students s ON s.id = ae.student_id AND s.tenant_id = ae.tenant_id
          WHERE ae.tenant_id = ${tenantId}::uuid
            AND ar.date >= ${windowStart}::date
            ${organizationFilter}
          GROUP BY ar.date, lower(m.status)
          ORDER BY ar.date
        `),
      ),
      requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
        this.prisma.$queryRaw<AttendanceStudentRateRow[]>(Prisma.sql`
          SELECT COUNT(*)::int as total,
            COUNT(*) FILTER (WHERE lower(m.status) = 'present')::int as present
          FROM attendance_entries ae
          CROSS JOIN LATERAL (SELECT ${effectiveMarkSql('ae')} AS status) AS m
          JOIN attendance_records ar ON ar.id = ae.attendance_record_id
          JOIN students s ON s.id = ae.student_id AND s.tenant_id = ae.tenant_id
          WHERE ae.tenant_id = ${tenantId}::uuid
            AND ar.date >= ${weekStart}::date
            ${organizationFilter}
          GROUP BY ae.student_id
        `),
      ),
    ]);

    return assembleAttendanceSummary({
      totalStudents,
      daily,
      studentRates,
      today,
      yesterday,
      weekStart,
    });
  }
}
