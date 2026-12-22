import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { publicationInForce } from './examination-policies/published-policy.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  capacityState,
  clampAssignedLimit,
  effectiveAt,
  loadAssignedProjectPage,
} from './university-research-supervision-read.helper';
import {
  SUPERVISION_ASSIGNED_PAGE_DEFAULT,
  SUPERVISION_ASSIGNED_PAGE_MAX,
  type UniversityResearchAssignedProjectPageDto,
  type UniversityResearchSupervisionAssignedQueryDto,
  type UniversityResearchSupervisionCapacityQueryDto,
  type UniversityResearchSupervisionCapacityViewDto,
} from './dto/university-research-supervision-read.dto';

/**
 * UniversityResearchSupervisionReadService - FR-018 / FR-022 / US-77.2.
 *
 * Read-only. The capacity gauge returns the programme's current effective
 * supervision rule (or RULE_MISSING / CAPACITY_UNDECIDED, never a default), the
 * supervisor's active effective-dated load counted exactly as the assignment
 * check counts it, and a minimum-disclosure flag for a declared conflict with
 * the project student.
 *
 * Authority (role rank grants nothing):
 *  - a supervisor reads their OWN gauge on a project they supervise (an
 *    effective supervisor_assignments row, or the project's recorded supervisor);
 *  - anyone else needs the research.supervisor.assign capability in the
 *    project's school (the chair who assigns). No grant source exists yet
 *    (OWNER-GRANT-001), so that path refuses until one does.
 * Every query carries tenant_id and the project's leaf organization_id; the
 * rule query also carries the programme.
 */
@Injectable()
export class UniversityResearchSupervisionReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async capacity(
    context: UniversityAuthorizationContext,
    projectId: string,
    query: UniversityResearchSupervisionCapacityQueryDto,
  ): Promise<UniversityResearchSupervisionCapacityViewDto> {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const scope = {
      tenant_id: tenantId,
      organization_id: project.organizationId,
    };
    const now = new Date();
    const callerStaff = await this.prisma.staff.findFirst({
      where: { ...scope, user_id: userId, deleted_at: null },
      select: { id: true },
    });
    const supervisorId = query.supervisor_id ?? callerStaff?.id ?? null;
    const isSelf =
      callerStaff !== null &&
      supervisorId !== null &&
      callerStaff.id === supervisorId &&
      (await this.supervisesProject(scope, project, callerStaff.id, now));
    if (!isSelf) {
      await this.capability.requireCapability(
        context,
        RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
        project.organizationId,
      );
    }
    if (supervisorId === null)
      throw new NotFoundException('Supervisor not found');
    const supervisor = await this.prisma.staff.findFirst({
      where: { ...scope, id: supervisorId, deleted_at: null },
      select: { id: true },
    });
    if (!supervisor) throw new NotFoundException('Supervisor not found');

    const publication = await publicationInForce(
      this.prisma,
      project,
      'supervision_rules',
      now,
    );
    const ruleRow = publication
      ? await this.prisma.supervision_rules.findFirst({
          where: {
            ...scope,
            programme_id: project.programId,
            id: publication.id,
          },
          select: {
            id: true,
            version: true,
            capacity: true,
            valid_from: true,
            valid_to: true,
          },
        })
      : null;
    const activeCount = await this.prisma.supervisor_assignments.count({
      where: { ...scope, supervisor_id: supervisorId, AND: effectiveAt(now) },
    });
    const conflict =
      await this.prisma.supervisor_conflict_declarations.findFirst({
        where: {
          ...scope,
          staff_id: supervisorId,
          person_id: project.studentId,
        },
        select: { id: true },
      });
    const rule = ruleRow ?? null;
    const { state, remaining } = capacityState(rule, activeCount);
    return {
      project_id: project.id,
      supervisor_id: supervisorId,
      state,
      rule,
      active_count: activeCount,
      remaining,
      conflicts: { declared_with_student: conflict !== null },
      as_of: now,
    };
  }

  async assigned(
    context: UniversityAuthorizationContext,
    query: UniversityResearchSupervisionAssignedQueryDto,
  ): Promise<UniversityResearchAssignedProjectPageDto> {
    const limit = clampAssignedLimit(
      query.limit,
      SUPERVISION_ASSIGNED_PAGE_DEFAULT,
      SUPERVISION_ASSIGNED_PAGE_MAX,
    );
    return loadAssignedProjectPage(
      this.prisma,
      context,
      limit,
      query.cursor,
      new Date(),
    );
  }

  private async supervisesProject(
    scope: { tenant_id: string; organization_id: string },
    project: { id: string; supervisorId: string },
    staffId: string,
    now: Date,
  ): Promise<boolean> {
    if (project.supervisorId === staffId) return true;
    const row = await this.prisma.supervisor_assignments.findFirst({
      where: {
        ...scope,
        project_id: project.id,
        supervisor_id: staffId,
        AND: effectiveAt(now),
      },
      select: { id: true },
    });
    return row !== null;
  }
}
