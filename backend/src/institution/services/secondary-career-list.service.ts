import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * SecondaryCareerListService — tenant-wide career-counseling reads for the
 * counselor workspace (/secondary/careers). The per-student GET +
 * horizontal-IDOR guard live in SecondaryUniversityService; these two reads are
 * staff-only (the controller role-gates them to ADMIN/TEACHER), so they list
 * every assessment in the caller's tenant. tenant_id is always resolved from the
 * JWT (profiles.tenant_id) — never trusted from the request.
 */
@Injectable()
export class SecondaryCareerListService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    return profile.tenant_id;
  }

  /** Tenant-scoped list of every career assessment (newest first). */
  async listCareerAssessments(userId: string, limit = 100) {
    const tenantId = await this.resolveTenant(userId);
    const take = Math.min(Math.max(limit, 1), 200);
    return this.prisma.career_assessments.findMany({
      where: { tenant_id: tenantId },
      orderBy: { assessment_date: 'desc' },
      take,
    });
  }

  /** Counselor dashboard stat cards, derived entirely from tenant-scoped data. */
  async getCareerStats(userId: string) {
    const tenantId = await this.resolveTenant(userId);

    const [assessments, totalForm4Students] = await Promise.all([
      this.prisma.career_assessments.findMany({
        where: { tenant_id: tenantId },
        select: { student_id: true, follow_up_date: true },
        take: 5000,
      }),
      // "Form 4" maps to the final secondary form; we approximate the eligible
      // cohort as active secondary students in the tenant. A missing grade model
      // must never throw the dashboard, so this is a best-effort count.
      this.prisma.students
        .count({ where: { tenant_id: tenantId, deleted_at: null } })
        .catch(() => 0),
    ]);

    const studentsCounseled = new Set(assessments.map((a) => a.student_id))
      .size;
    const pendingReviews = assessments.filter(
      (a) => a.follow_up_date != null && a.follow_up_date >= new Date(),
    ).length;

    return {
      totalSessions: assessments.length,
      studentsCounseled,
      assessmentsDone: assessments.length,
      pendingReviews,
      totalForm4Students,
    };
  }
}
