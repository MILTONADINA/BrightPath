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
import { applyEthicsTransition } from './university-research-ethics-transition.helper';
import { ethicsDrafterFor } from './university-research-ethics-drafter.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import type {
  RecordEthicsApprovalDto,
  RevokeEthicsApprovalDto,
} from './dto/university-research-ethics.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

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
    await this.capability.requireIndependentApproval(
      context,
      RESEARCH_CAPABILITY.ETHICS_APPROVE,
      project.organizationId,
      await ethicsDrafterFor(this.prisma, context, project),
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
        await writeAuditWithFact(tx, {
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

  /**
   * Revokes an approval (terminal). Requires ETHICS_APPROVE in the school. The
   * spec names no suspend or reinstate operation, so the service exposes only
   * revocation; `suspended` remains a state the collection gate refuses.
   */
  async revokeApproval(
    context: UniversityAuthorizationContext,
    projectId: string,
    approvalId: string,
    dto: RevokeEthicsApprovalDto,
  ) {
    const project = await loadProjectInWriteScope(
      this.prisma,
      context,
      projectId,
    );
    // FR-064: a school nomination is compared with the drafter, so it never
    // serves the drafter; a recorded grant keeps its effect on revocation.
    const drafterId = await ethicsDrafterFor(this.prisma, context, project);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.ETHICS_APPROVE,
      project.organizationId,
      drafterId ?? undefined,
    );
    return applyEthicsTransition(
      this.prisma,
      context,
      { projectId: project.id, organizationId: project.organizationId },
      approvalId,
      dto.intent_id,
      'revoke',
    );
  }
}
