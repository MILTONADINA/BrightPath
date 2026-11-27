import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import { loadActorRelationships } from './university-research-access.helper';
import {
  evaluateResearchAccess,
  type ResearchPurpose,
} from './research-access.helper';

/**
 * UniversityResearchAccessService - FR-022 / US-77.1. The one research read path
 * that checks relationships. The project is loaded inside tenant and school scope
 * (outside it: 404), then the caller's live relationships decide the purpose
 * (a missing one: 403 AUTHORITY_MISSING naming the purpose). Role rank is never input.
 */
@Injectable()
export class UniversityResearchAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async readProject(
    context: UniversityAuthorizationContext,
    projectId: string,
    purpose: ResearchPurpose,
  ) {
    const project = await loadResearchProjectInScope(
      this.prisma,
      context.tenantId,
      context.organizationScope,
      projectId,
    );
    assertScopeCoversOrganization(
      context.organizationScope,
      project.organizationId,
      'that project school',
    );
    const relationships = await loadActorRelationships(
      this.prisma,
      context,
      project,
    );
    const verdict = evaluateResearchAccess(
      {
        tenantId: project.tenantId,
        organizationId: project.organizationId,
        projectId: project.id,
        facultyId: null,
        departmentId: null,
      },
      {
        tenantId: context.tenantId,
        organizationId: project.organizationId,
        relationships,
      },
      purpose,
    );
    if (!verdict.allowed) {
      if (verdict.status === 404)
        throw new NotFoundException('Research project not found');
      throw new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'No relationship on this project grants this purpose',
        { pendingDecision: purpose },
      );
    }
    return {
      id: project.id,
      proposal_version: project.proposalVersion,
      purpose,
      relationship: verdict.relationship,
    };
  }
}
