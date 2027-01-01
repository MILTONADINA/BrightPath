/**
 * Feature 77 FR-040: the picker lists. Each is admitted by the capability of the
 * act it serves (stored grant or named approver) in the school the query names,
 * or, for examination records, by the caller's own examiner appointment.
 */
import { ForbiddenException, Injectable } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ResearchActPeopleQueryDto,
  ResearchActProjectQueryDto,
  ResearchActRecordQueryDto,
} from './dto/university-research-act-reads.dto';
import {
  candidateStaff,
  recordChoices,
  staffNames,
} from './research-act-records.helper';
import {
  RESEARCH_CAPABILITY,
  type ResearchCapability,
} from './research-capability.helper';
import { projectParties } from './research-own-project.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import {
  keysetPage,
  pageLimit,
  type ScreenScope,
} from './university-research-screen-reads.helper';

type Caller = Pick<ScreenScope, 'tenantId' | 'userId'>;

const EXAMINATION: ResearchCapability[] = [
  RESEARCH_CAPABILITY.EXAMINER_APPOINT,
  RESEARCH_CAPABILITY.RESULT_ISSUE,
];

@Injectable()
export class UniversityResearchActReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async projects(caller: Caller, query: ResearchActProjectQueryDto) {
    const scope = { ...caller, organizationId: query.organization_id };
    const appointed =
      query.act === 'supervisor'
        ? await this.require(scope, [RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN])
        : await this.examinationReach(scope);
    const limit = pageLimit(query.limit);
    const tenant_id = scope.tenantId;
    const me = await this.prisma.students.findMany({
      where: { tenant_id, profile_id: scope.userId },
      select: { id: true },
      take: 100,
    });
    const rows = await this.prisma.research_projects.findMany({
      where: {
        tenant_id,
        id: {
          ...(query.cursor ? { gt: query.cursor } : {}),
          ...(appointed ? { in: appointed } : {}),
        },
        student_program_enrollments: {
          is: {
            tenant_id,
            // Nobody is offered their own project.
            student_id: { notIn: me.map((row) => row.id) },
            programs: {
              is: { tenant_id, organization_id: scope.organizationId },
            },
          },
        },
      },
      select: { id: true, title: true, proposal_version: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return keysetPage(
      rows,
      limit,
      (row) => row.id,
      rows.slice(0, limit).map((row) => ({
        id: row.id,
        label: row.title,
        proposal_version: row.proposal_version,
      })),
    );
  }

  async people(
    caller: Caller,
    projectId: string,
    query: ResearchActPeopleQueryDto,
  ) {
    const scope = { ...caller, organizationId: query.organization_id };
    await this.require(scope, [
      query.act === 'supervisor'
        ? RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN
        : RESEARCH_CAPABILITY.EXAMINER_APPOINT,
    ]);
    const project = await this.project(scope, projectId);
    const parties = await projectParties(this.prisma, project);
    const limit = pageLimit(query.limit);
    const page = await candidateStaff(this.prisma, scope, parties, query);
    const shown = page.slice(0, limit).map((row) => row.id);
    const names = await staffNames(this.prisma, scope.tenantId, shown);
    return keysetPage(
      page,
      limit,
      (row) => row.id,
      shown.map((id) => ({ id, label: names.get(id) ?? 'Unnamed staff' })),
    );
  }

  async records(
    caller: Caller,
    projectId: string,
    query: ResearchActRecordQueryDto,
  ) {
    const scope = { ...caller, organizationId: query.organization_id };
    const mine = await this.appointedProjects(scope);
    // Refused before the project is looked up: a refusal names no project.
    if (!mine.includes(projectId)) await this.require(scope, EXAMINATION);
    const project = await this.project(scope, projectId);
    const limit = pageLimit(query.limit);
    const items = await recordChoices(this.prisma, scope, project.id, query);
    return keysetPage(items, limit, (row) => row.id, items.slice(0, limit));
  }

  private project(scope: ScreenScope, projectId: string) {
    return loadResearchProjectInScope(
      this.prisma,
      scope.tenantId,
      { tenantWide: false, organizationIds: [scope.organizationId] },
      projectId,
    );
  }

  /** A holder sees the school; an appointed examiner only their projects. */
  private async examinationReach(scope: ScreenScope) {
    for (const capability of EXAMINATION)
      if (await this.holds(scope, capability)) return null;
    const mine = await this.appointedProjects(scope);
    if (mine.length) return mine;
    return this.require(scope, EXAMINATION);
  }

  private async appointedProjects(scope: ScreenScope): Promise<string[]> {
    const tenant_id = scope.tenantId;
    const organization_id = scope.organizationId;
    const staff = await this.prisma.staff.findFirst({
      where: {
        tenant_id,
        organization_id,
        user_id: scope.userId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!staff) return [];
    const rows = await this.prisma.examiner_appointments.findMany({
      where: { tenant_id, organization_id, examiner_id: staff.id },
      select: { project_id: true },
      take: 100,
    });
    return [...new Set(rows.map((row) => row.project_id))];
  }

  private holds(scope: ScreenScope, capability: ResearchCapability) {
    return this.capability.holdsCapability(
      scope,
      capability,
      scope.organizationId,
    );
  }

  /** Any one of the capabilities; none is refused. Answers null (the school). */
  private async require(
    scope: ScreenScope,
    any: ResearchCapability[],
  ): Promise<null> {
    for (const capability of any)
      if (await this.holds(scope, capability)) return null;
    throw new ForbiddenException({
      code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      message: 'The research capability for this action is not granted',
    });
  }
}
