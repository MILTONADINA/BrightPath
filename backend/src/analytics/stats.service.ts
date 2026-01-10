import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  private async getTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id)
      throw new UnauthorizedException('User is not associated with a tenant');
    return profile.tenant_id;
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
          employment_status: { in: ['active', 'probation'] },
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
    });
    const trends = new Map<
      string,
      { present: number; absent: number; late: number; total: number }
    >();
    records.forEach((record) => {
      const dateStr = record.date.toISOString().split('T')[0];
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
    });
    const trends = new Map<
      string,
      { invoiced: number; collected: number; outstanding: number }
    >();
    invoices.forEach((inv) => {
      const monthStr = inv.created_at.toISOString().slice(0, 7);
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
          name: g.subjects.name,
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
          users: {
            org_users: {
              some: { organization_id: { not: undefined } },
            },
          },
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

  // Stubs (non-async as they don't await anything)
  fetchSystemHealthMetrics() {
    return [];
  }
  recordSystemHealthMetric() {
    return null;
  }
  fetchPerformanceMetrics() {
    return [];
  }
  recordPerformanceMetric() {
    return null;
  }
  fetchLatestUsageSnapshot() {
    return null;
  }
  getNetworkAnalytics() {
    return null;
  }
  getAttendanceByClass() {
    return [];
  }
  getRevenueByPaymentMethod() {
    return {};
  }
  getTopPerformers() {
    return [];
  }
  fetchEngagementMetrics() {
    return [];
  }
  getStudentEnrollmentStats() {
    // Placeholder matching frontend interface strictness
    return { active: 0, graduated: 0, withdrawn: 0, transferred: 0 };
  }
  getOnboardingFunnelData() {
    return null;
  }
  trackOnboardingEvent() {
    return { success: true };
  }
}
