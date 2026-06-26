import { Injectable, Logger } from '@nestjs/common';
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
  private readonly logger = new Logger(AttendanceSummaryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  async getAttendanceSummary(userId: string): Promise<AttendanceSummary> {
    const tenantId = await this.dashboard.getTenantId(userId);
    if (!tenantId) return emptyAttendanceSummary();

    try {
      const today = await resolveTenantLocalDate(this.prisma, tenantId);
      const yesterday = shiftDate(today, 1);
      const weekStart = shiftDate(today, 6); // trailing 7 days incl. today
      const windowStart = shiftDate(today, 13); // two 7-day windows

      const [totalStudents, daily, studentRates] = await Promise.all([
        this.prisma.students.count({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            current_status: 'active',
          },
        }),
        this.prisma.$queryRaw<AttendanceDailyRow[]>`
          SELECT to_char(ar.date, 'YYYY-MM-DD') as day,
            lower(ae.status) as status, COUNT(*)::int as count
          FROM attendance_entries ae
          JOIN attendance_records ar ON ar.id = ae.attendance_record_id
          WHERE ae.tenant_id = ${tenantId}::uuid
            AND ar.date >= ${windowStart}::date
          GROUP BY ar.date, lower(ae.status)
          ORDER BY ar.date
        `,
        this.prisma.$queryRaw<AttendanceStudentRateRow[]>`
          SELECT COUNT(*)::int as total,
            COUNT(*) FILTER (WHERE lower(ae.status) = 'present')::int as present
          FROM attendance_entries ae
          JOIN attendance_records ar ON ar.id = ae.attendance_record_id
          WHERE ae.tenant_id = ${tenantId}::uuid
            AND ar.date >= ${weekStart}::date
          GROUP BY ae.student_id
        `,
      ]);

      return assembleAttendanceSummary({
        totalStudents,
        daily,
        studentRates,
        today,
        yesterday,
        weekStart,
      });
    } catch (error) {
      this.logger.error(
        'getAttendanceSummary failed',
        error instanceof Error ? error.message : error,
      );
      return emptyAttendanceSummary();
    }
  }
}
