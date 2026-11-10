import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { intervalInvalid } from './university-research-calendar.helper';
import {
  approvalDigest,
  approvalView,
  loadProjectInWriteScope,
} from './university-research-ethics.helper';
import {
  applyEthicsTransition,
  type EthicsTransition,
} from './university-research-ethics-transition.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import type {
  RecordEthicsApprovalDto,
  RevokeEthicsApprovalDto,
} from './dto/university-research-ethics.dto';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchEthicsService - FR-007 / US-77.4 / FR-001. Records,
 * suspends, reinstates and revokes effective-dated ethics and safety scopes
 * (subject classes and sites). Every write requires the ETHICS_APPROVE
 * capability in the project's school (deny by default; role labels grant
 * nothing). A suspension or revocation is a state change with its own instant,
 * so a later research-data collection is refused by the gate that the spec's
 * collection operation applies (no such operation is in the API table yet).
 * Every write is tenant- and school-predicated, audited in the same transaction
 * and replays by intent_id.
 */
@Injectable()
export class UniversityResearchEthicsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async recordApproval(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: RecordEthicsApprovalDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectInWriteScope(
      this.prisma,
      context,
      projectId,
    );
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.ETHICS_APPROVE,
      project.organizationId,
    );
    const siteIds = dto.site_ids ?? [];
    const validTo = dto.valid_to ?? null;
    if (validTo !== null && Date.parse(validTo) <= Date.parse(dto.valid_from)) {
      throw intervalInvalid('INTERVAL_INVALID');
    }
    const digest = approvalDigest(
      project.id,
      dto.scope,
      siteIds,
      dto.valid_from,
      validTo,
    );
    const committed = await this.prisma.research_ethics_approvals.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return approvalView(committed);
    }
    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_ethics_approvals.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            scope: [...dto.scope],
            site_ids: [...siteIds],
            valid_from: new Date(dto.valid_from),
            valid_to: validTo === null ? null : new Date(validTo),
            intent_id: dto.intent_id,
            intent_digest: digest,
            recorded_by: userId,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.ethics.changed',
            resource_type: 'research_ethics_approval',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: { change: 'recorded', scope: [...dto.scope] },
            status: 'success',
          },
        });
        return created;
      });
      return approvalView(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  /** Revokes an approval (terminal). Requires ETHICS_APPROVE in the school. */
  revokeApproval(
    context: UniversityAuthorizationContext,
    projectId: string,
    approvalId: string,
    dto: RevokeEthicsApprovalDto,
  ) {
    return this.transition(context, projectId, approvalId, dto, 'revoke');
  }

  /** Suspends an active approval from the instant of the write (FR-007). */
  suspendApproval(
    context: UniversityAuthorizationContext,
    projectId: string,
    approvalId: string,
    dto: RevokeEthicsApprovalDto,
  ) {
    return this.transition(context, projectId, approvalId, dto, 'suspend');
  }

  /** Reinstates a suspended approval; a revoked approval cannot be reinstated. */
  reinstateApproval(
    context: UniversityAuthorizationContext,
    projectId: string,
    approvalId: string,
    dto: RevokeEthicsApprovalDto,
  ) {
    return this.transition(context, projectId, approvalId, dto, 'reinstate');
  }

  private async transition(
    context: UniversityAuthorizationContext,
    projectId: string,
    approvalId: string,
    dto: RevokeEthicsApprovalDto,
    action: EthicsTransition,
  ) {
    const project = await loadProjectInWriteScope(
      this.prisma,
      context,
      projectId,
    );
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.ETHICS_APPROVE,
      project.organizationId,
    );
    return applyEthicsTransition(
      this.prisma,
      context,
      { projectId: project.id, organizationId: project.organizationId },
      approvalId,
      dto.intent_id,
      action,
    );
  }
}
