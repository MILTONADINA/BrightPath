import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { intervalInvalid } from './university-research-calendar.helper';
import {
  approvalDigest,
  approvalView,
  loadProjectInWriteScope,
  revokeDigest,
} from './university-research-ethics.helper';
import type {
  RecordEthicsApprovalDto,
  RevokeEthicsApprovalDto,
} from './dto/university-research-ethics.dto';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchEthicsService - FR-007 / US-77.4. Records and revokes
 * effective-dated ethics and safety scopes (subject classes and sites). A
 * revocation is a state change with its own instant, so a later collection is
 * refused by UniversityResearchCollectionService. Every write is tenant- and
 * school-predicated, audited in the same transaction and replays by intent_id.
 */
@Injectable()
export class UniversityResearchEthicsService {
  constructor(private readonly prisma: PrismaService) {}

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

  async revokeApproval(
    context: UniversityAuthorizationContext,
    projectId: string,
    approvalId: string,
    dto: RevokeEthicsApprovalDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectInWriteScope(
      this.prisma,
      context,
      projectId,
    );
    const current = await this.prisma.research_ethics_approvals.findFirst({
      where: {
        id: approvalId,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
      },
    });
    if (!current) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Ethics approval not found',
      );
    }
    const digest = revokeDigest(current.id);
    if (current.state === 'revoked') {
      if (
        current.state_intent_id === dto.intent_id &&
        current.state_intent_digest === digest
      ) {
        return approvalView(current);
      }
      throw intentConflict();
    }
    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const changed = await tx.research_ethics_approvals.updateMany({
          where: {
            id: current.id,
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            state: 'active',
          },
          data: {
            state: 'revoked',
            state_changed_at: new Date(),
            state_intent_id: dto.intent_id,
            state_intent_digest: digest,
          },
        });
        if (changed.count !== 1) throw intentConflict();
        const revoked = await tx.research_ethics_approvals.findFirstOrThrow({
          where: { id: current.id, tenant_id: tenantId },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.ethics.changed',
            resource_type: 'research_ethics_approval',
            resource_id: current.id,
            school_id: project.organizationId,
            changes: { change: 'revoked' },
            status: 'success',
          },
        });
        return revoked;
      });
      return approvalView(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }
}
