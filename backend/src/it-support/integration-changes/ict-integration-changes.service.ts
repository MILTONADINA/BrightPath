import { Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { IctAdminScope } from '../services/ict-admin-capability.guard';
import { ictSemanticDigest, runIctIntent } from '../services/ict-intent.helper';
import {
  ictNotFound,
  ictServiceScopeWhere,
} from '../services/ict-services.helper';
import type {
  IctIntegrationChangeListQueryDto,
  IctIntegrationChangePageDto,
  IctIntegrationChangeProposeDto,
  IctIntegrationChangeResponseDto,
  IctIntegrationChangeReviewDto,
} from './ict-integration-changes.dto';
import {
  ICT_CHANGE_SELECT,
  assertReviewable,
  ictChangeAuditChanges,
  ictChangeScopeWhere,
  stateConflict,
  toIctChangeResponse,
} from './ict-integration-changes.helper';
import {
  listIctIntegrationChanges,
  writeIctChangeAudit,
} from './ict-integration-changes-records.helper';

/**
 * Feature 20 US-20.5 / FR-012 (BP-ICT-INTEGRATION-ADMIN-001): propose, list and
 * review integration configuration changes. Proposing or reviewing records
 * intent and evidence only; neither reaches a provider. Apply lives in
 * IctIntegrationApplyService behind the separate `ict.integration.apply`.
 */
@Injectable()
export class IctIntegrationChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    scope: IctAdminScope,
    query: IctIntegrationChangeListQueryDto,
  ): Promise<IctIntegrationChangePageDto> {
    return listIctIntegrationChanges(this.prisma, scope, query);
  }

  async propose(
    scope: IctAdminScope,
    dto: IctIntegrationChangeProposeDto,
  ): Promise<IctIntegrationChangeResponseDto> {
    const service = await this.prisma.ict_service_records.findFirst({
      where: ictServiceScopeWhere(scope, dto.service_id),
      select: { id: true, organization_id: true },
    });
    if (!service) throw ictNotFound();
    const organizationId = service.organization_id;
    return runIctIntent(
      this.prisma,
      {
        tenantId: scope.tenantId,
        organizationId,
        actorId: scope.actorId,
        intentId: dto.intent_id,
        operation: 'ict.integration.propose',
        digest: ictSemanticDigest({ ...dto }),
      },
      async (tx) => {
        const row = await tx.ict_integration_changes.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: organizationId,
            service_id: service.id,
            provider_account_ref: dto.provider_account_ref,
            environment: dto.environment,
            configuration_ref: dto.configuration_ref,
            state: 'proposed',
            proposed_by: scope.actorId,
          },
          select: ICT_CHANGE_SELECT,
        });
        await writeIctChangeAudit(
          this.audit,
          tx,
          scope,
          row.id,
          organizationId,
          'CREATE',
          ictChangeAuditChanges('propose', 'proposed', row.version, service.id),
        );
        return { resourceId: row.id, result: toIctChangeResponse(row) };
      },
      (id) => this.findOne(scope, id),
    );
  }

  async review(
    scope: IctAdminScope,
    changeId: string,
    dto: IctIntegrationChangeReviewDto,
  ): Promise<IctIntegrationChangeResponseDto> {
    const change = await this.prisma.ict_integration_changes.findFirst({
      where: ictChangeScopeWhere(scope, changeId),
      select: ICT_CHANGE_SELECT,
    });
    if (!change) throw ictNotFound();
    const organizationId = change.organization_id;
    return runIctIntent(
      this.prisma,
      {
        tenantId: scope.tenantId,
        organizationId,
        actorId: scope.actorId,
        intentId: dto.intent_id,
        operation: 'ict.integration.review',
        digest: ictSemanticDigest({ ...dto, change_id: changeId }),
      },
      async (tx) => {
        assertReviewable(change, scope.actorId, dto);
        const state = dto.decision === 'approve' ? 'approved' : 'rejected';
        const where = {
          ...ictChangeScopeWhere(scope, changeId),
          organization_id: organizationId,
        };
        const moved = await tx.ict_integration_changes.updateMany({
          where: {
            ...where,
            state: 'proposed',
            version: dto.version,
            proposed_by: { not: scope.actorId },
          },
          data: {
            state,
            reviewed_by: scope.actorId,
            reviewed_provider_account_ref: dto.provider_account_ref,
            reviewed_environment: dto.environment,
            reviewer_evidence_ref: dto.reviewer_evidence_ref,
            reviewed_at: new Date(),
            version: { increment: 1 },
          },
        });
        if (moved.count !== 1) throw stateConflict();
        const row = await tx.ict_integration_changes.findFirstOrThrow({
          where,
          select: ICT_CHANGE_SELECT,
        });
        await writeIctChangeAudit(
          this.audit,
          tx,
          scope,
          row.id,
          organizationId,
          'UPDATE',
          ictChangeAuditChanges('review', state, row.version, row.service_id),
        );
        return { resourceId: row.id, result: toIctChangeResponse(row) };
      },
      (id) => this.findOne(scope, id),
    );
  }

  /** Scoped read used for intent replay; uniform not-found. */
  async findOne(
    scope: IctAdminScope,
    changeId: string,
  ): Promise<IctIntegrationChangeResponseDto> {
    const row = await this.prisma.ict_integration_changes.findFirst({
      where: ictChangeScopeWhere(scope, changeId),
      select: ICT_CHANGE_SELECT,
    });
    if (!row) throw ictNotFound();
    return toIctChangeResponse(row);
  }
}
