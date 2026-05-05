import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatsMetricsService {
  private readonly logger = new Logger(StatsMetricsService.name);

  constructor(private prisma: PrismaService) {}

  async fetchSystemHealthMetrics() {
    try {
      const dbCheck = await this.prisma.$queryRaw<
        Array<{ ok: number }>
      >`SELECT 1 as ok`;
      const tables = await this.prisma.$queryRaw<
        Array<{ count: bigint }>
      >`SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'`;
      return {
        database: dbCheck?.length > 0 ? 'connected' : 'disconnected',
        tableCount: Number(tables?.[0]?.count || 0),
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        'fetchSystemHealthMetrics failed',
        error instanceof Error ? error.message : error,
      );
      return {
        database: 'disconnected',
        tableCount: 0,
        timestamp: new Date().toISOString(),
      };
    }
  }

  recordSystemHealthMetric() {
    return { success: true };
  }

  async fetchPerformanceMetrics() {
    try {
      const dbSize = await this.prisma.$queryRaw<
        Array<{ size: string }>
      >`SELECT pg_size_pretty(pg_database_size(current_database())) as size`;
      return {
        databaseSize: dbSize?.[0]?.size || 'unknown',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        'fetchPerformanceMetrics failed',
        error instanceof Error ? error.message : error,
      );
      return { databaseSize: 'unknown', timestamp: new Date().toISOString() };
    }
  }

  recordPerformanceMetric() {
    return { success: true };
  }

  async fetchLatestUsageSnapshot() {
    try {
      const [students, staff, invoices] = await Promise.all([
        this.prisma.students.count({ where: { current_status: 'active' } }),
        this.prisma.staff.count({ where: { deleted_at: null } }),
        this.prisma.invoices.count(),
      ]);
      return { students, staff, invoices, timestamp: new Date().toISOString() };
    } catch (error) {
      this.logger.error(
        'fetchLatestUsageSnapshot failed',
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }

  async getNetworkAnalytics() {
    try {
      const [tenants, schools, totalStudents] = await Promise.all([
        this.prisma.tenants.count(),
        this.prisma.schools.count(),
        this.prisma.students.count({ where: { current_status: 'active' } }),
      ]);
      return { tenants, schools, totalStudents };
    } catch (error) {
      this.logger.error(
        'getNetworkAnalytics failed',
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }

  async getAttendanceByClass(tenantId: string) {
    try {
      const records = await this.prisma.$queryRaw<
        Array<{
          class_section_id: string;
          name: string;
          present: bigint;
          total: bigint;
        }>
      >`
        SELECT cs.id as class_section_id, cs.name,
          COUNT(CASE WHEN ae.status = 'present' THEN 1 END) as present,
          COUNT(ae.id) as total
        FROM class_sections cs
        LEFT JOIN attendance_records ar ON ar.class_section_id = cs.id
        LEFT JOIN attendance_entries ae ON ae.attendance_record_id = ar.id
        WHERE cs.tenant_id = ${tenantId}::uuid
        GROUP BY cs.id, cs.name ORDER BY cs.name LIMIT 50
      `;
      return records.map((r) => ({
        classId: r.class_section_id,
        className: r.name,
        presentCount: Number(r.present),
        totalCount: Number(r.total),
        rate:
          Number(r.total) > 0
            ? Math.round((Number(r.present) / Number(r.total)) * 100)
            : 0,
      }));
    } catch (error) {
      this.logger.error(
        'getAttendanceByClass failed',
        error instanceof Error ? error.message : error,
      );
      return [];
    }
  }

  async getRevenueByPaymentMethod(tenantId: string) {
    try {
      const results = await this.prisma.$queryRaw<
        Array<{ method: string; total: number }>
      >`
        SELECT COALESCE(payment_method, 'unknown') as method, SUM(amount::numeric) as total
        FROM payments WHERE status = 'completed' AND tenant_id = ${tenantId}::uuid
        GROUP BY payment_method ORDER BY total DESC
      `;
      const methods: Record<string, number> = {};
      results.forEach((r) => {
        methods[r.method] = Number(r.total);
      });
      return methods;
    } catch (error) {
      this.logger.error(
        'getRevenueByPaymentMethod failed',
        error instanceof Error ? error.message : error,
      );
      return {};
    }
  }

  async getTopPerformers(tenantId: string) {
    try {
      const results = await this.prisma.$queryRaw<
        Array<{ student_id: string; full_name: string; avg_pct: number }>
      >`
        SELECT g.student_id, p.full_name, ROUND(AVG(g.percentage), 2) as avg_pct
        FROM grades g JOIN students s ON g.student_id = s.id JOIN profiles p ON s.profile_id = p.id
        WHERE g.tenant_id = ${tenantId}::uuid GROUP BY g.student_id, p.full_name ORDER BY avg_pct DESC LIMIT 10
      `;
      return results.map((r) => ({
        studentId: r.student_id,
        name: r.full_name,
        averageScore: Number(r.avg_pct),
      }));
    } catch (error) {
      this.logger.error(
        'getTopPerformers failed',
        error instanceof Error ? error.message : error,
      );
      return [];
    }
  }

  async fetchEngagementMetrics() {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const [logins, assignments] = await Promise.all([
        this.prisma.audit_logs.count({
          where: {
            action: { contains: 'login' },
            created_at: { gte: thirtyDaysAgo },
          },
        }),
        this.prisma.assignment_submissions.count({
          where: { submitted_at: { gte: thirtyDaysAgo } },
        }),
      ]);
      return { logins, assignmentSubmissions: assignments, period: '30d' };
    } catch (error) {
      this.logger.error(
        'fetchEngagementMetrics failed',
        error instanceof Error ? error.message : error,
      );
      return [];
    }
  }

  async getStudentEnrollmentStats() {
    try {
      const [active, graduated, withdrawn, transferred] = await Promise.all([
        this.prisma.students.count({ where: { current_status: 'active' } }),
        this.prisma.students.count({ where: { current_status: 'graduated' } }),
        this.prisma.students.count({ where: { current_status: 'withdrawn' } }),
        this.prisma.students.count({
          where: { current_status: 'transferred' },
        }),
      ]);
      return { active, graduated, withdrawn, transferred };
    } catch (error) {
      this.logger.error(
        'getStudentEnrollmentStats failed',
        error instanceof Error ? error.message : error,
      );
      return { active: 0, graduated: 0, withdrawn: 0, transferred: 0 };
    }
  }

  async getOnboardingFunnelData() {
    try {
      const states = await this.prisma.onboarding_state.findMany({
        select: { current_step: true, total_steps: true, completed_at: true },
        take: 100,
      });
      const total = states.length;
      const completed = states.filter((s) => s.completed_at != null).length;
      const stepCounts = new Map<number, number>();
      states.forEach((s) => {
        const step = s.current_step || 0;
        stepCounts.set(step, (stepCounts.get(step) || 0) + 1);
      });
      return {
        total,
        completed,
        inProgress: total - completed,
        steps: Array.from(stepCounts.entries()).map(([step, count]) => ({
          step,
          count,
        })),
      };
    } catch (error) {
      this.logger.error(
        'getOnboardingFunnelData failed',
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }

  trackOnboardingEvent() {
    return { success: true };
  }
}
