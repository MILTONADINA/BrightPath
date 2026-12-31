import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { findCurrentTerm } from '../common/current-term.helper';
import { maxMarksExactAtResponseEdge } from '../grades/grades-max-exact.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** A term surfaced on the principal grade-release page. */
export interface TermForRelease {
  id: string;
  name: string;
  start_date: Date;
  end_date: Date;
}

/** An assessment listed for release within a term. */
export interface AssessmentForRelease {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  /** FR-006: exact maximum as a decimal string (response-edge rounding boundary). */
  max_marks_exact: string | null;
  due_date: Date | null;
  is_published: boolean;
  created_at: Date;
  terms: { id: string; name: string } | null;
}

/** Entered-grade count per assessment. */
export interface GradeStatData {
  assessment_id: string;
  entered_count: number;
}

/**
 * Read-side service for the principal grade-release page. Tenant id is always
 * resolved from the JWT subject (never request params/body); every query is
 * tenant-scoped and capped. Missing/absent data yields an honest empty result.
 */
@Injectable()
export class PrincipalGradeReleaseService {
  constructor(private readonly prisma: PrismaService) {}

  private requireScope(
    scope: ActorOrganizationScope | undefined,
  ): ActorOrganizationScope {
    if (!scope || (!scope.tenantWide && scope.organizationIds.length === 0)) {
      throw new ForbiddenException('Grade-release organization scope required');
    }
    return scope;
  }

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** The current term for release, or null when there is none (FR-003). */
  async currentTerm(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<TermForRelease | null> {
    this.requireScope(actorScope);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const term = await findCurrentTerm(this.prisma, tenantId);
    if (!term) return null;
    const { id, name, start_date, end_date } = term;
    return { id, name, start_date, end_date };
  }

  /** Assessments belonging to a term (tenant-scoped), newest first. */
  async termAssessments(
    userId: string,
    termId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<AssessmentForRelease[]> {
    const scope = this.requireScope(actorScope);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.assessments.findMany({
      where: {
        tenant_id: tenantId,
        term_id: termId,
        ...(scope.tenantWide
          ? {}
          : {
              classes: {
                is: { organization_id: { in: scope.organizationIds } },
              },
            }),
      },
      select: {
        id: true,
        name: true,
        type: true,
        max_marks: true,
        max_marks_exact: true,
        due_date: true,
        is_published: true,
        created_at: true,
        terms: { select: { id: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => ({
      ...r,
      max_marks_exact: maxMarksExactAtResponseEdge(r.max_marks_exact),
      terms: r.terms ?? null,
    }));
  }

  /** Entered-grade count per assessment for a term (tenant-scoped). */
  async gradeStats(
    userId: string,
    termId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<GradeStatData[]> {
    const scope = this.requireScope(actorScope);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.grades.groupBy({
      by: ['assessment_id'],
      where: {
        tenant_id: tenantId,
        term_id: termId,
        deleted_at: null,
        // INV-CONTRACT-031: a relation filter bypasses the assessments proxy,
        // so the tombstone predicate must be explicit here.
        assessments: {
          is: {
            deleted_at: null,
            ...(scope.tenantWide
              ? {}
              : {
                  classes: {
                    is: { organization_id: { in: scope.organizationIds } },
                  },
                }),
          },
        },
      },
      _count: { _all: true },
      orderBy: { assessment_id: 'asc' },
      take: 1000,
    });
    return rows.map((r) => ({
      assessment_id: r.assessment_id,
      entered_count: r._count._all,
    }));
  }

  /** Count of active students in the tenant. */
  async activeStudentCount(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<{ count: number }> {
    const scope = this.requireScope(actorScope);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
        deleted_at: null,
        current_status: 'active',
      },
    });
    return { count };
  }
}
