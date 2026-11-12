import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { UniversityResearchAccessService } from './university-research-access.service';
import {
  authorityStatusView,
  loadActivatedFamilies,
  loadResearchAuthorityGrants,
} from './university-research-authority.helper';
import type { ResearchAction } from './research-authority.helper';

/**
 * UniversityResearchAuthorityService - FR-001 / FR-002 / US-77.1. Reports, per
 * dependent action, whether every separate authority it needs is currently held
 * and, when not, which decision the pending state waits for. The caller must hold a
 * live supervision relationship on the project (role labels grant nothing; outside
 * the school the project answers 404). Authorities are read from the records that
 * are the decisions; a proposal approval never stands in for another kind.
 */
@Injectable()
export class UniversityResearchAuthorityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: UniversityResearchAccessService,
  ) {}

  async status(
    context: UniversityAuthorizationContext,
    projectId: string,
    action: ResearchAction | undefined,
  ) {
    await this.access.readProject(context, projectId, 'supervision');
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const now = new Date();
    const [grants, activated] = await Promise.all([
      loadResearchAuthorityGrants(this.prisma, project),
      loadActivatedFamilies(this.prisma, project, now),
    ]);
    return authorityStatusView(project, grants, activated, now, action);
  }
}
