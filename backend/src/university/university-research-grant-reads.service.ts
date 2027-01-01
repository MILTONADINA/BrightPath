import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import {
  keysetPage,
  namesOf,
  otherPeoplesProjects,
  pageLimit,
  projectsInTransition,
  type ScreenScope,
} from './university-research-screen-reads.helper';
import type { ResearchScreenPageQueryDto } from './dto/university-research-screen-reads.dto';

type Caller = { tenantId: string; userId: string };

/**
 * Feature 77 FR-037: the reads of the named holder of research.grant.issue at
 * the acting school. Nobody else gets them.
 */
@Injectable()
export class UniversityResearchGrantReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async projects(caller: Caller, query: ResearchScreenPageQueryDto) {
    const scope = await this.holder(caller, query.organization_id);
    const limit = pageLimit(query.limit);
    const rows = await projectsInTransition(
      this.prisma,
      scope,
      'approved',
      limit,
      query.cursor,
    );
    const items = await otherPeoplesProjects(
      this.prisma,
      scope,
      rows.slice(0, limit).map((row) => row.project_id),
    );
    return keysetPage(rows, limit, (row) => row.project_id, items);
  }

  async grants(
    caller: Caller,
    projectId: string,
    query: ResearchScreenPageQueryDto,
  ) {
    const scope = await this.holder(caller, query.organization_id);
    const project = await this.project(scope, projectId);
    const limit = pageLimit(query.limit);
    const rows = await this.prisma.research_data_grants.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        project_id: project.id,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const names = await namesOf(
      this.prisma,
      scope.tenantId,
      page.map((row) => row.holder_user_id),
    );
    const items = page.map((row) => ({
      id: row.id,
      holder_user_id: row.holder_user_id,
      holder_name: names.get(row.holder_user_id) ?? null,
      purpose: row.purpose,
      active: row.active,
      valid_to: row.valid_to?.toISOString() ?? null,
      revoked_at: row.revoked_at?.toISOString() ?? null,
    }));
    return keysetPage(rows, limit, (row) => row.id, items);
  }

  /** The members FR-024 lets hold a grant, never the issuer. */
  async recipients(
    caller: Caller,
    projectId: string,
    query: ResearchScreenPageQueryDto,
  ) {
    const scope = await this.holder(caller, query.organization_id);
    await this.project(scope, projectId);
    const limit = pageLimit(query.limit);
    const rows = await this.prisma.user_roles.findMany({
      where: {
        tenant_id: scope.tenantId,
        OR: [
          { organization_id: scope.organizationId },
          { organization_id: null },
        ],
        user_id: {
          not: scope.userId,
          ...(query.cursor ? { gt: query.cursor } : {}),
        },
      },
      distinct: ['user_id'],
      orderBy: { user_id: 'asc' },
      select: { user_id: true },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const names = await namesOf(
      this.prisma,
      scope.tenantId,
      page.map((row) => row.user_id),
    );
    const items = page.map((row) => ({
      user_id: row.user_id,
      name: names.get(row.user_id) ?? null,
    }));
    return keysetPage(rows, limit, (row) => row.user_id, items);
  }

  private project(scope: ScreenScope, projectId: string) {
    return loadResearchProjectInScope(
      this.prisma,
      scope.tenantId,
      { tenantWide: false, organizationIds: [scope.organizationId] },
      projectId,
    );
  }

  private async holder(
    caller: Caller,
    organizationId: string,
  ): Promise<ScreenScope> {
    await this.capability.requireCapability(
      caller,
      RESEARCH_CAPABILITY.GRANT_ISSUE,
      organizationId,
    );
    return { ...caller, organizationId };
  }
}
