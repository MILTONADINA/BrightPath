import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UsageMetricsService } from './usage-metrics.service';
import { FINANCE_VIEW_ROLES } from './dashboard-stats-roles';

@Injectable()
export class StatsDashboardService {
  private readonly logger = new Logger(StatsDashboardService.name);

  constructor(
    private prisma: PrismaService,
    private readonly usageMetrics: UsageMetricsService,
  ) {}

  async getTenantId(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id || '';
  }

  async getDashboardStats(userId: string, roles: string[] = []) {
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
        where: { tenant_id: tenantId, deleted_at: null },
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
      where: {
        tenant_id: tenantId,
        // Canonical spelling is double-l; single-l 'canceled' matched no row.
        status: { not: 'cancelled' },
        deleted_at: null,
      },
      _sum: { total_amount: true, amount_paid: true },
    });
    const totalInvoiced = Number(invoiceStats._sum.total_amount || 0);
    const totalCollected = Number(invoiceStats._sum.amount_paid || 0);
    const collectionRate =
      totalInvoiced > 0
        ? Math.round((totalCollected / totalInvoiced) * 100)
        : 0;

    const gradeWhere = { tenant_id: tenantId, deleted_at: null };
    const [gradedCount, passedCount] = await Promise.all([
      this.prisma.grades.count({
        where: { ...gradeWhere, percentage: { not: null } },
      }),
      this.prisma.grades.count({
        where: { ...gradeWhere, percentage: { gte: 50 } },
      }),
    ]);
    const passRate =
      gradedCount > 0 ? Math.round((passedCount / gradedCount) * 100) : 0;

    const canSeeFinance = roles.some((r) => FINANCE_VIEW_ROLES.includes(r));
    return {
      totalStudents,
      activeStudents,
      totalStaff,
      totalClasses,
      attendanceRate,
      passRate,
      pendingInvites,
      // Financial fields are gated: only finance/leadership roles see school-wide
      // revenue + collection rate (a subject teacher must not).
      ...(canSeeFinance ? { collectionRate, revenue: totalCollected } : {}),
    };
  }

  async getAcademicPerformance(userId: string, termId?: string) {
    const tenantId = await this.getTenantId(userId);
    const where: Prisma.gradesWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };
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

  async getRecentSignups(userId: string, days = 30) {
    const tenantId = await this.getTenantId(userId);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    return this.prisma.profiles.findMany({
      where: { tenant_id: tenantId, created_at: { gte: startDate } },
      orderBy: { created_at: 'desc' },
      select: { created_at: true, status: true },
      take: 100,
    });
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
    return this.usageMetrics.calculateRealTimeUsage(tenantId);
  }
}
