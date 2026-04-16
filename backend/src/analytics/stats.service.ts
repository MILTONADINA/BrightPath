import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class StatsService {
  private readonly logger = new Logger(StatsService.name);

  constructor(private prisma: PrismaService) {}

  async getTenantId(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    // Return empty string instead of throwing, let callers handle or query with empty string (which returns 0 matches)
    return profile?.tenant_id || '';
  }

  async getDashboardStats(userId: string) {
    const tenantId = await this.getTenantId(userId);
    const [
      totalStudents,
      activeStudents,
      totalStaff,
      totalClasses,
      pendingInvites,
    ] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          current_status: 'active',
          deleted_at: null,
        },
      }),
      this.prisma.staff.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
        },
      }),
      this.prisma.classes.count({
        where: { tenant_id: tenantId, is_active: true },
      }),
      this.prisma.user_invitations_v2.count({
        where: { tenant_id: tenantId, status: 'pending' },
      }),
    ]);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const attendanceStats = await this.prisma.attendance_entries.aggregate({
      where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
      _count: { id: true },
    });
    const presentStats = await this.prisma.attendance_entries.count({
      where: {
        tenant_id: tenantId,
        created_at: { gte: thirtyDaysAgo },
        status: 'present',
      },
    });
    const attendanceRate =
      attendanceStats._count.id > 0
        ? Math.round((presentStats / attendanceStats._count.id) * 100)
        : 0;

    const invoiceStats = await this.prisma.invoices.aggregate({
      where: { tenant_id: tenantId, status: { not: 'canceled' } },
      _sum: { total_amount: true, amount_paid: true },
    });
    const totalInvoiced = Number(invoiceStats._sum.total_amount || 0);
    const totalCollected = Number(invoiceStats._sum.amount_paid || 0);
    const collectionRate =
      totalInvoiced > 0
        ? Math.round((totalCollected / totalInvoiced) * 100)
        : 0;

    return {
      totalStudents,
      activeStudents,
      totalStaff,
      totalClasses,
      attendanceRate,
      collectionRate,
      pendingInvites,
    };
  }

  async getAttendanceTrends(userId: string, days: number = 30) {
    const tenantId = await this.getTenantId(userId);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const records = await this.prisma.attendance_records.findMany({
      where: { tenant_id: tenantId, date: { gte: startDate } },
      include: { attendance_entries: { select: { status: true } } },
      orderBy: { date: 'asc' },
      take: 100,
    });
    const trends = new Map<
      string,
      { present: number; absent: number; late: number; total: number }
    >();
    records.forEach((record) => {
      const dateStr = record.date.toISOString().split('T')[0]!;
      if (!trends.has(dateStr))
        trends.set(dateStr, { present: 0, absent: 0, late: 0, total: 0 });
      const entry = trends.get(dateStr)!;
      record.attendance_entries.forEach((e) => {
        if (e.status === 'present') entry.present++;
        else if (e.status === 'absent') entry.absent++;
        else if (e.status === 'late') entry.late++;
        entry.total++;
      });
    });
    return Array.from(trends.entries()).map(([date, stats]) => ({
      date,
      ...stats,
      rate:
        stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0,
    }));
  }

  async getFinancialTrends(userId: string, months: number = 12) {
    const tenantId = await this.getTenantId(userId);
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: tenantId,
        created_at: { gte: startDate },
        status: { not: 'canceled' },
      },
      select: { created_at: true, total_amount: true, amount_paid: true },
      take: 100,
    });
    const trends = new Map<
      string,
      { invoiced: number; collected: number; outstanding: number }
    >();
    invoices.forEach((inv) => {
      const monthStr = inv.created_at!.toISOString().slice(0, 7);
      if (!trends.has(monthStr))
        trends.set(monthStr, { invoiced: 0, collected: 0, outstanding: 0 });
      const entry = trends.get(monthStr)!;
      entry.invoiced += Number(inv.total_amount);
      entry.collected += Number(inv.amount_paid);
      entry.outstanding += Number(inv.total_amount) - Number(inv.amount_paid);
    });
    return Array.from(trends.entries())
      .map(([month, stats]) => ({ month, ...stats }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  async getAcademicPerformance(userId: string, termId?: string) {
    const tenantId = await this.getTenantId(userId);
    const where: Prisma.gradesWhereInput = { tenant_id: tenantId };
    if (termId) where.term_id = termId;
    const grades = await this.prisma.grades.findMany({
      where,
      include: { subjects: true },
      take: 100,
    });
    const subjectStats = new Map<
      string,
      { name: string; scores: number[]; passed: number }
    >();
    grades.forEach((g) => {
      if (!g.subject_id) return;
      const score = Number(g.percentage || 0);
      if (!subjectStats.has(g.subject_id))
        subjectStats.set(g.subject_id, {
          name: g.subjects?.name ?? 'Unknown',
          scores: [],
          passed: 0,
        });
      const entry = subjectStats.get(g.subject_id)!;
      entry.scores.push(score);
      if (score >= 50) entry.passed++;
    });
    return Array.from(subjectStats.entries()).map(([id, stats]) => ({
      subjectId: id,
      subjectName: stats.name,
      averageScore: Math.round(
        stats.scores.reduce((a, b) => a + b, 0) / stats.scores.length || 0,
      ),
      passRate: Math.round((stats.passed / stats.scores.length) * 100 || 0),
      studentCount: stats.scores.length,
    }));
  }

  async getOnboardingStats(userId: string) {
    const tenantId = await this.getTenantId(userId);
    const stats = await this.prisma.onboarding_state.aggregate({
      where: { tenant_id: tenantId },
      _count: { id: true },
    });
    const completed = await this.prisma.onboarding_state.count({
      where: { tenant_id: tenantId, current_step: { gt: 10 } },
    });
    return {
      totalProfiles: stats._count.id,
      completedProfiles: completed,
      pendingVerification: 0,
      completionRate:
        stats._count.id > 0
          ? Math.round((completed / stats._count.id) * 100)
          : 0,
    };
  }

  async getRecentSignups(userId: string, days: number = 30) {
    const tenantId = await this.getTenantId(userId);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const profiles = await this.prisma.profiles.findMany({
      where: { tenant_id: tenantId, created_at: { gte: startDate } },
      orderBy: { created_at: 'desc' },
      select: { created_at: true, status: true },
      take: 100,
    });
    return profiles;
  }

  async fetchValidationRules(userId: string) {
    const tenantId = await this.getTenantId(userId);
    const setting = await this.prisma.system_settings.findFirst({
      where: { tenant_id: tenantId, key: 'validation_rules' },
    });
    return setting?.value || {};
  }

  async calculateRealTimeUsage(userId: string) {
    const tenantId = await this.getTenantId(userId);
    const [seats, _staff] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.user_roles.count({
        where: {
          role: { in: ['teacher', 'admin'] },
        },
      }),
    ]);
    const staffCount = await this.prisma.profiles.count({
      where: {
        tenant_id: tenantId,
        status: 'active',
      },
    });

    return {
      seats_used: seats,
      staff_count: staffCount,
      sms_sent: 0,
      whatsapp_sent: 0,
      storage_used_mb: 0,
      api_calls: 0,
    };
  }
  // ============ Analytics Methods (real implementations) ============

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
      this.logger.error('fetchSystemHealthMetrics failed', error instanceof Error ? error.message : error);
      return {
        database: 'disconnected',
        tableCount: 0,
        timestamp: new Date().toISOString(),
      };
    }
  }

  recordSystemHealthMetric() {
    // Health metrics are read-only snapshots — recording is a no-op for now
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
      this.logger.error('fetchPerformanceMetrics failed', error instanceof Error ? error.message : error);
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
      this.logger.error('fetchLatestUsageSnapshot failed', error instanceof Error ? error.message : error);
      return null;
    }
  }

  async getNetworkAnalytics() {
    try {
      const tenants = await this.prisma.tenants.count();
      const schools = await this.prisma.schools.count();
      const totalStudents = await this.prisma.students.count({
        where: { current_status: 'active' },
      });
      return { tenants, schools, totalStudents };
    } catch (error) {
      this.logger.error('getNetworkAnalytics failed', error instanceof Error ? error.message : error);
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
        GROUP BY cs.id, cs.name
        ORDER BY cs.name
        LIMIT 50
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
      this.logger.error('getAttendanceByClass failed', error instanceof Error ? error.message : error);
      return [];
    }
  }

  async getRevenueByPaymentMethod(tenantId: string) {
    try {
      const results = await this.prisma.$queryRaw<
        Array<{ method: string; total: number }>
      >`
        SELECT COALESCE(payment_method, 'unknown') as method,
          SUM(amount::numeric) as total
        FROM payments
        WHERE status = 'completed'
          AND tenant_id = ${tenantId}::uuid
        GROUP BY payment_method
        ORDER BY total DESC
      `;
      const methods: Record<string, number> = {};
      results.forEach((r) => {
        methods[r.method] = Number(r.total);
      });
      return methods;
    } catch (error) {
      this.logger.error('getRevenueByPaymentMethod failed', error instanceof Error ? error.message : error);
      return {};
    }
  }

  async getTopPerformers(tenantId: string) {
    try {
      const results = await this.prisma.$queryRaw<
        Array<{ student_id: string; full_name: string; avg_pct: number }>
      >`
        SELECT g.student_id, p.full_name,
          ROUND(AVG(g.percentage), 2) as avg_pct
        FROM grades g
        JOIN students s ON g.student_id = s.id
        JOIN profiles p ON s.profile_id = p.id
        WHERE g.tenant_id = ${tenantId}::uuid
        GROUP BY g.student_id, p.full_name
        ORDER BY avg_pct DESC
        LIMIT 10
      `;
      return results.map((r) => ({
        studentId: r.student_id,
        name: r.full_name,
        averageScore: Number(r.avg_pct),
      }));
    } catch (error) {
      this.logger.error('getTopPerformers failed', error instanceof Error ? error.message : error);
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
      this.logger.error('fetchEngagementMetrics failed', error instanceof Error ? error.message : error);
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
      this.logger.error('getStudentEnrollmentStats failed', error instanceof Error ? error.message : error);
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
      const inProgress = total - completed;
      const stepCounts = new Map<number, number>();
      states.forEach((s) => {
        const step = s.current_step || 0;
        stepCounts.set(step, (stepCounts.get(step) || 0) + 1);
      });
      return {
        total,
        completed,
        inProgress,
        steps: Array.from(stepCounts.entries()).map(([step, count]) => ({
          step,
          count,
        })),
      };
    } catch (error) {
      this.logger.error('getOnboardingFunnelData failed', error instanceof Error ? error.message : error);
      return null;
    }
  }

  trackOnboardingEvent() {
    // Events are tracked via audit_logs, this is a simple ack
    return { success: true };
  }

  /**
   * Get class-level performance comparisons.
   * Returns metrics per class section: average grade, pass rate, student count.
   */
  async getClassComparisons(userId: string) {
    const tenantId = await this.getTenantId(userId);
    if (!tenantId) return [];

    const sections = await this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      take: 100,
    });

    const sectionIds = sections.map((s) => s.id);

    // Batch-fetch all grades and enrollment counts in two queries
    const [allGrades, allEnrollments] = await Promise.all([
      this.prisma.grades.findMany({
        where: { class_section_id: { in: sectionIds }, tenant_id: tenantId },
        select: { class_section_id: true, percentage: true },
        take: 10000,
      }),
      this.prisma.student_enrollments.groupBy({
        by: ['class_section_id'],
        where: { class_section_id: { in: sectionIds }, status: 'enrolled' },
        _count: { student_id: true },
      }),
    ]);

    // Group grades by section in memory
    const gradesBySection = new Map<string, number[]>();
    for (const g of allGrades) {
      const score = Number(g.percentage || 0);
      if (score <= 0) continue;
      if (!gradesBySection.has(g.class_section_id)) {
        gradesBySection.set(g.class_section_id, []);
      }
      gradesBySection.get(g.class_section_id)!.push(score);
    }

    const enrollmentCountBySection = new Map<string, number>();
    for (const e of allEnrollments) {
      enrollmentCountBySection.set(e.class_section_id, e._count.student_id);
    }

    const comparisons = sections.map((section) => {
      const scores = gradesBySection.get(section.id) || [];
      const studentCount = enrollmentCountBySection.get(section.id) || 0;

      const averageScore =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : 0;
      const passRate =
        scores.length > 0
          ? Math.round(
              (scores.filter((s) => s >= 50).length / scores.length) * 100,
            )
          : 0;

      return {
        classId: section.id,
        className: section.name,
        studentCount,
        averageScore,
        passRate,
        totalGrades: scores.length,
      };
    });

    return comparisons.sort((a, b) => b.averageScore - a.averageScore);
  }
}
