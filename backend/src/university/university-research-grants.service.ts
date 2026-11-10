import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import {
  activeGrantsFor,
  draftIntentConflict,
} from './university-research-drafts.helper';
import { hasPurposeGrant } from './research-draft-partition.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { isUniqueViolation } from './university-research-review.helper';
import type { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchGrantsService - FR-010 / US-77.5. One grant per holder,
 * project and purpose. Purposes are separate: a draft_access grant never opens
 * participant data, and no grant is inherited from another purpose.
 */
@Injectable()
export class UniversityResearchGrantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  /**
   * Issuing a grant needs the research.grant.issue capability in the project's
   * school (OWNER-GRANT-001: a role label is no authority, and with none
   * configured every issuance is refused) and may never name the issuer as the
   * holder, so a caller cannot manufacture the access they need.
   */
  async createGrant(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreatePurposeGrantDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.GRANT_ISSUE,
      project.organizationId,
    );
    if (dto.holder_user_id === userId)
      throw new DomainException(
        ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
        'A research data grant cannot be issued to its own issuer',
      );
    const committed = await this.prisma.research_data_grants.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (
        committed.purpose !== dto.purpose ||
        committed.project_id !== project.id ||
        committed.holder_user_id !== dto.holder_user_id
      )
        throw draftIntentConflict();
      return committed;
    }
    const live = await this.prisma.research_data_grants.findFirst({
      where: {
        tenant_id: tenantId,
        project_id: project.id,
        holder_user_id: dto.holder_user_id,
        purpose: dto.purpose,
        active: true,
      },
    });
    if (live) return live;
    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_data_grants.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            holder_user_id: dto.holder_user_id,
            purpose: dto.purpose,
            granted_by: userId,
            intent_id: dto.intent_id,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.grant.created',
            resource_type: 'research_data_grant',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: { purpose: dto.purpose },
            status: 'success',
          },
        });
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw draftIntentConflict();
      throw error;
    }
  }

  /**
   * The participant-data purpose check. A draft_access grant never satisfies it;
   * only an active participant_data grant for this holder and project does.
   */
  async participantDataAccess(
    context: UniversityAuthorizationContext,
    projectId: string,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const grants = await activeGrantsFor(
      this.prisma,
      tenantId,
      project,
      userId,
    );
    if (!hasPurposeGrant(grants, userId, project.id, 'participant_data'))
      throw new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'A participant data access grant is required',
        { pendingDecision: 'participant data access grant' },
      );
    return {
      project_id: project.id,
      purpose: 'participant_data',
      access: 'granted',
    };
  }
}
