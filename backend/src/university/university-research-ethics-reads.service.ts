import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { approvalView } from './university-research-ethics.helper';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import {
  activelyApproved,
  keysetPage,
  otherPeoplesProjects,
  pageLimit,
  projectsInTransition,
  type ScreenScope,
} from './university-research-screen-reads.helper';
import type {
  ResearchEthicsRequestQueryDto,
  ResearchScreenPageQueryDto,
} from './dto/university-research-screen-reads.dto';

/**
 * Feature 77 FR-035 / FR-036: the reads of the named holder of
 * research.ethics.approve at the acting school. Nobody else gets them.
 */
@Injectable()
export class UniversityResearchEthicsReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async requests(
    caller: { tenantId: string; userId: string },
    query: ResearchEthicsRequestQueryDto,
  ) {
    const scope = await this.holder(caller, query.organization_id);
    const limit = pageLimit(query.limit);
    const recorded = query.view === 'recorded';
    const rows = recorded
      ? await this.approvedProjects(scope, limit, query.cursor)
      : await projectsInTransition(
          this.prisma,
          scope,
          'referred_for_ethics',
          limit,
          query.cursor,
        );
    const ids = rows.slice(0, limit).map((row) => row.project_id);
    const approved = recorded
      ? null
      : await activelyApproved(this.prisma, scope, ids);
    const items = await otherPeoplesProjects(
      this.prisma,
      scope,
      approved ? ids.filter((id) => !approved.has(id)) : ids,
    );
    return keysetPage(rows, limit, (row) => row.project_id, items);
  }

  async approvals(
    caller: { tenantId: string; userId: string },
    projectId: string,
    query: ResearchScreenPageQueryDto,
  ) {
    const scope = await this.holder(caller, query.organization_id);
    const project = await loadResearchProjectInScope(
      this.prisma,
      scope.tenantId,
      { tenantWide: false, organizationIds: [scope.organizationId] },
      projectId,
    );
    const limit = pageLimit(query.limit);
    const rows = await this.prisma.research_ethics_approvals.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        project_id: project.id,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const items = rows.slice(0, limit).map(approvalView);
    return keysetPage(rows, limit, (row) => row.id, items);
  }

  private approvedProjects(scope: ScreenScope, limit: number, cursor?: string) {
    return this.prisma.research_ethics_approvals.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        state: 'active',
        OR: [{ valid_to: null }, { valid_to: { gt: new Date() } }],
        ...(cursor ? { project_id: { gt: cursor } } : {}),
      },
      distinct: ['project_id'],
      orderBy: { project_id: 'asc' },
      select: { project_id: true },
      take: limit + 1,
    });
  }

  /** A read approves nothing, so the source needs no drafter for it. */
  private async holder(
    caller: { tenantId: string; userId: string },
    organizationId: string,
  ): Promise<ScreenScope> {
    await this.capability.requireCapability(
      caller,
      RESEARCH_CAPABILITY.ETHICS_APPROVE,
      organizationId,
      { withdraws: true },
    );
    return { ...caller, organizationId };
  }
}
