import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { startOfTenantLocalDay } from '../../common/tenant-timezone.util';
import {
  careerScopeSql,
  careerScopeWhere,
  careerStudentScopeWhere,
  resolveCareerStaffScope,
} from './secondary-career-scope.helper';

/**
 * SecondaryCareerListService — tenant-wide career-counseling reads for the
 * counselor workspace (/secondary/careers). The per-student GET +
 * horizontal-IDOR guard live in SecondaryUniversityService; these two reads are
 * staff-only (ADMIN/TEACHER/PRINCIPAL) and bounded to the schools of the role
 * rows that admit the route (SEC-F8, ADR-006); a tenant-wide row keeps tenant
 * reach. tenant_id is always resolved from the JWT — never from the request.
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

  /** School-scoped list of career assessments (newest first). */
  async listCareerAssessments(userId: string, limit = 100) {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveCareerStaffScope(this.prisma, tenantId, userId);
    // The controller rejects malformed query strings. Keep this service-level
    // boundary honest for internal callers too: NaN/Infinity must never reach
    // Prisma as `take`.
    const take = Number.isFinite(limit)
      ? Math.min(Math.max(Math.trunc(limit), 1), 200)
      : 100;
    return this.prisma.career_assessments.findMany({
      where: careerScopeWhere(tenantId, scope),
      orderBy: { assessment_date: 'desc' },
      take,
    });
  }

  /** Counselor dashboard stat cards, derived entirely from tenant-scoped data. */
  async getCareerStats(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveCareerStaffScope(this.prisma, tenantId, userId);
    const where = careerScopeWhere(tenantId, scope);
    // follow_up_date is @db.Date: a follow-up due today is still pending (gte).
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);

    // Full-set DB-side aggregates. The old take:5000 findMany + JS
    // reduce/Set/filter silently truncated every stat card for any tenant with
    // >5000 all-time career assessments. totalSessions/assessmentsDone and
    // pendingReviews are now COUNTs, and studentsCounseled is a
    // COUNT(DISTINCT student_id) — all over the entire tenant set, no cap.
    const [totalSessions, distinctRows, pendingReviews, totalForm4Students] =
      await Promise.all([
        this.prisma.career_assessments.count({ where }),
        this.prisma.$queryRaw<Array<{ students_counseled: number | bigint }>>(
          Prisma.sql`
            SELECT COUNT(DISTINCT student_id) AS students_counseled
            FROM career_assessments ca
            WHERE ca.tenant_id = ${tenantId}::uuid
            ${careerScopeSql(scope)}
          `,
        ),
        // Mirrors the old JS filter (follow_up_date != null && >= now); an SQL
        // `gte` inherently excludes NULLs, so the semantics are identical.
        this.prisma.career_assessments.count({
          where: { ...where, follow_up_date: { gte: startOfToday } },
        }),
        // "Form 4" maps to the final secondary form; we approximate the eligible
        // cohort as active secondary students in the tenant. INV-TRUTH-001: this
        // count is rendered as "of N Form 4s", so a failed read must reject; `0`
        // would falsely report a genuinely empty cohort during a database outage.
        this.prisma.students.count({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            ...careerStudentScopeWhere(scope),
          },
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
