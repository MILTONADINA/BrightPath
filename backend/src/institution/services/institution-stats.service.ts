import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import {
  ACTIVE_RELEASE_PROFILE,
  ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
  admittedLevelsOf,
} from '../../common/active-release-profile';
import type { InstitutionSchoolLevel } from '../../common/full-platform-coverage-census.catalogue';
import { assertInstitutionLevelAdmitted } from '../institution-level-admission.helper';
import {
  type ActorOrganizationScope,
  organizationRecordScopeWhere,
} from '../../common/organization-scope.helper';
import {
  homeworkSchoolWhere,
  INSTITUTION_STAFF_ROLES,
  learnerListScopeWhere,
  staffSchoolScope,
} from './institution-learner-scope.helper';
import {
  type JuniorSecondaryStats,
  PENDING_APPLICATION_STATUSES,
  type PrePrimaryStats,
  type PrimaryStats,
  type SecondaryStats,
} from './institution-stats.types';

/**
 * Institution dashboard aggregates (tenant-scoped). Every method resolves the
 * caller's tenant from profiles and returns an all-zero result when the caller
 * has no tenant — never a fabricated count.
 *
 * Notes on honest derivations:
 *  - JSS activePathways counts approved student pathway selections; pending or
 *    rejected choices are not active.
 *  - Primary activePrefects counts prefect_board (the only prefect store in the
 *    schema; primary schools reuse it). activeHomework counts lms_assignments
 *    that are open (no due date, or due date in the future).
 */
@Injectable()
export class InstitutionStatsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(ACTIVE_RELEASE_PROFILE)
    private readonly profile: ActiveReleaseProfile = UNSIGNED_EMPTY_RELEASE_PROFILE,
  ) {}

  /** Feature 61 FR-003: refuse a non-admitted level before any domain read. */
  private admit(level: InstitutionSchoolLevel): void {
    assertInstitutionLevelAdmitted(
      level,
      admittedLevelsOf(this.profile ?? UNSIGNED_EMPTY_RELEASE_PROFILE),
    );
  }

  private schools(
    tenantId: string,
    userId: string,
    granted?: ActorOrganizationScope,
  ) {
    return staffSchoolScope(
      this.prisma,
      tenantId,
      userId,
      INSTITUTION_STAFF_ROLES,
      granted,
    );
  }

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** SEC-F8-SIB: learner-linked counters cover only the caller's schools. */
  private learners(
    tenantId: string,
    userId: string,
    granted?: ActorOrganizationScope,
  ) {
    return learnerListScopeWhere(
      this.prisma,
      tenantId,
      userId,
      INSTITUTION_STAFF_ROLES,
      granted,
    );
  }

  async juniorSecondaryStats(
    userId: string,
    granted?: ActorOrganizationScope,
  ): Promise<JuniorSecondaryStats> {
    this.admit('JUNIOR_SECONDARY');
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { activePathways: 0, clubCount: 0 };
    const [activePathways, clubCount] = await Promise.all([
      this.prisma.student_pathway_selections.count({
        where: {
          ...(await this.learners(tenantId, userId, granted)),
          status: 'approved',
        },
      }),
      this.prisma.student_clubs.count({
        where: {
          tenant_id: tenantId,
          is_active: true,
          ...organizationRecordScopeWhere(
            await this.schools(tenantId, userId, granted),
          ),
        },
      }),
    ]);
    return { activePathways, clubCount };
  }

  async prePrimaryStats(
    userId: string,
    granted?: ActorOrganizationScope,
  ): Promise<PrePrimaryStats> {
    this.admit('PRE_PRIMARY');
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { totalMilestoneRecords: 0, todayReports: 0 };
    // report_date is @db.Date; "today" must be the TENANT-LOCAL calendar day.
    // Server-local setHours(0,0,0,0) is UTC midnight on Vercel, so near midnight
    // an EAT (UTC+3) tenant would count the wrong day's reports.
    const todayLocal = await resolveTenantLocalDate(this.prisma, tenantId);
    const start = new Date(`${todayLocal}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    const scope = await this.learners(tenantId, userId, granted);
    const [totalMilestoneRecords, todayReports] = await Promise.all([
      this.prisma.child_milestone_progress.count({ where: scope }),
      this.prisma.daily_activity_reports.count({
        where: { ...scope, report_date: { gte: start, lt: end } },
      }),
    ]);
    return { totalMilestoneRecords, todayReports };
  }

  async primaryStats(
    userId: string,
    granted?: ActorOrganizationScope,
  ): Promise<PrimaryStats> {
    this.admit('PRIMARY');
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { activeHomework: 0, activePrefects: 0 };
    const [activeHomework, activePrefects] = await Promise.all([
      this.prisma.lms_assignments.count({
        where: {
          tenant_id: tenantId,
          ...homeworkSchoolWhere(await this.schools(tenantId, userId, granted)),
          OR: [{ due_date: null }, { due_date: { gte: new Date() } }],
        },
      }),
      this.prisma.prefect_board.count({
        where: {
          ...(await this.learners(tenantId, userId, granted)),
          is_active: true,
        },
      }),
    ]);
    return { activeHomework, activePrefects };
  }

  async secondaryStats(
    userId: string,
    granted?: ActorOrganizationScope,
  ): Promise<SecondaryStats> {
    this.admit('SECONDARY');
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { pendingApplications: 0, activeCombinations: 0 };
    const [pendingApplications, activeCombinations] = await Promise.all([
      this.prisma.university_applications.count({
        where: {
          ...(await this.learners(tenantId, userId, granted)),
          status: { in: PENDING_APPLICATION_STATUSES },
        },
      }),
      this.prisma.subject_combinations.count({
        where: {
          tenant_id: tenantId,
          is_active: true,
          ...organizationRecordScopeWhere(
            await this.schools(tenantId, userId, granted),
          ),
        },
      }),
    ]);
    return { pendingApplications, activeCombinations };
  }
}
