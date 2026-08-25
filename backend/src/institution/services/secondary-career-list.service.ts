import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { startOfTenantLocalDay } from '../../common/tenant-timezone.util';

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
    // The controller rejects malformed query strings. Keep this service-level
    // boundary honest for internal callers too: NaN/Infinity must never reach
    // Prisma as `take`.
    const take = Number.isFinite(limit)
      ? Math.min(Math.max(Math.trunc(limit), 1), 200)
      : 100;
    return this.prisma.career_assessments.findMany({
      where: { tenant_id: tenantId },
      orderBy: { assessment_date: 'desc' },
      take,
    });
  }

  /** Counselor dashboard stat cards, derived entirely from tenant-scoped data. */
  async getCareerStats(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    // follow_up_date is @db.Date: a follow-up due today is still pending (gte).
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);

    // Full-set DB-side aggregates. The old take:5000 findMany + JS
    // reduce/Set/filter silently truncated every stat card for any tenant with
    // >5000 all-time career assessments. totalSessions/assessmentsDone and
    // pendingReviews are now COUNTs, and studentsCounseled is a
    // COUNT(DISTINCT student_id) — all over the entire tenant set, no cap.
    const [totalSessions, distinctRows, pendingReviews, totalForm4Students] =
      await Promise.all([
        this.prisma.career_assessments.count({
          where: { tenant_id: tenantId },
        }),
        this.prisma.$queryRaw<Array<{ students_counseled: number | bigint }>>(
          Prisma.sql`
            SELECT COUNT(DISTINCT student_id) AS students_counseled
            FROM career_assessments
            WHERE tenant_id = ${tenantId}::uuid
          `,
        ),
        // Mirrors the old JS filter (follow_up_date != null && >= now); an SQL
        // `gte` inherently excludes NULLs, so the semantics are identical.
        this.prisma.career_assessments.count({
          where: { tenant_id: tenantId, follow_up_date: { gte: startOfToday } },
        }),
        // "Form 4" maps to the final secondary form; we approximate the eligible
        // cohort as active secondary students in the tenant. INV-TRUTH-001: this
        // count is rendered as "of N Form 4s", so a failed read must reject; `0`
        // would falsely report a genuinely empty cohort during a database outage.
        this.prisma.students.count({
          where: { tenant_id: tenantId, deleted_at: null },
        }),
      ]);

    const studentsCounseled = Number(distinctRows[0]?.students_counseled) || 0;

    return {
      totalSessions,
      studentsCounseled,
      assessmentsDone: totalSessions,
      pendingReviews,
      totalForm4Students,
    };
  }
}
