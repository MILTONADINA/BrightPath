import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ResearchActorContext } from './research-actor-context.helper';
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
import {
  currentDataGrantWhere,
  grantValidTo,
  revokeDataGrant,
} from './research-data-grant-lifetime.helper';
import {
  assertGrantHolder,
  insertDataGrant,
  refuseGrant,
} from './research-data-grant-issue.helper';
import { ethicsDrafterFor } from './university-research-ethics-drafter.helper';
import type {
  CreatePurposeGrantDto,
  RevokePurposeGrantDto,
} from './dto/university-research-drafts.dto';

/**
 * UniversityResearchGrantsService - FR-010 / FR-024 / US-77.5. One current
 * grant per holder, project and purpose. Purposes are separate: a draft_access
 * grant never opens participant data, and no grant is inherited from another
 * purpose. A grant ends at its valid_to or when revoked (FR-024).
 */
@Injectable()
export class UniversityResearchGrantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  /**
   * Feature 77 FR-024 / FR-002 / FR-022: issuing a grant needs a current
   * research.grant.issue capability in the project's school (a role label is
   * no authority; with none configured every issuance is refused,
   * OWNER-GRANT-001), and a grant may never name its issuer as the holder, so
   * no caller manufactures the purpose access the partition then accepts. The
   * holder must be a member of the same tenant covering the school (FR-024).
   * Every refusal is audited before any effect, without the holder or project.
   * The project's researcher and protocol submitters are refused (FR-100).
   */
  async createGrant(
    context: ResearchActorContext,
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
    // Feature 30 FR-100: nobody opens their own project's data.
    const drafter = await ethicsDrafterFor(this.prisma, context, project);
    if (drafter?.toLowerCase() === userId.toLowerCase())
      await refuseGrant(
        this.prisma,
        context,
        project.organizationId,
        'DRAFTER_CANNOT_ISSUE',
      );
    // One identity: the columns are uuid, which ignore letter case (INV-AUTHZ-358).
    if (dto.holder_user_id.toLowerCase() === userId.toLowerCase())
      await refuseGrant(
        this.prisma,
        context,
        project.organizationId,
        'SELF_GRANT',
      );
    await assertGrantHolder(
      this.prisma,
      context,
      project.organizationId,
      dto.holder_user_id,
    );
    const now = new Date();
    const validTo = grantValidTo(dto.valid_to, now);
    const committed = await this.prisma.research_data_grants.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        intent_id: dto.intent_id,
      },
    });
    if (committed) {
      if (
        committed.purpose !== dto.purpose ||
        committed.project_id !== project.id ||
        committed.holder_user_id !== dto.holder_user_id ||
        committed.granted_by !== userId ||
        committed.valid_to?.getTime() !== validTo.getTime()
      )
        throw draftIntentConflict();
      return committed;
    }
    const live = await this.prisma.research_data_grants.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        holder_user_id: dto.holder_user_id,
        purpose: dto.purpose,
        ...currentDataGrantWhere(now),
      },
    });
    if (live) return live;
    return insertDataGrant(
      this.prisma,
      context,
      project,
      dto,
      { now, validTo },
      (tx) => this.fence(tx, context, project.organizationId),
    );
  }

  /**
   * FR-024: revoking a grant needs the same research.grant.issue capability in
   * the project's school. Effective on the next request: every purpose check
   * reads current grants only (research-data-grant-lifetime.helper.ts).
   */
  async revokeGrant(
    context: ResearchActorContext,
    projectId: string,
    grantId: string,
    dto: RevokePurposeGrantDto,
  ) {
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.GRANT_ISSUE,
      project.organizationId,
    );
    return revokeDataGrant(
      this.prisma,
      context,
      project,
      grantId,
      dto.intent_id,
      (tx) => this.fence(tx, context, project.organizationId),
    );
  }

  private fence(
    tx: Prisma.TransactionClient,
    context: ResearchActorContext,
    organizationId: string,
  ) {
    return this.capability.fence(
      tx,
      context,
      RESEARCH_CAPABILITY.GRANT_ISSUE,
      organizationId,
    );
  }

  /**
   * The participant-data purpose check. A draft_access grant never satisfies it;
   * only a current (active, unrevoked, unexpired) participant_data grant for
   * this holder and project does.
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
