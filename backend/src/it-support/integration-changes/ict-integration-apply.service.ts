import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { IctAdminScope } from '../services/ict-admin-capability.guard';
import { ictSemanticDigest, runIctIntent } from '../services/ict-intent.helper';
import { ictNotFound } from '../services/ict-services.helper';
import type {
  IctIntegrationChangeApplyDto,
  IctIntegrationChangeResponseDto,
} from './ict-integration-changes.dto';
import {
  ICT_CHANGE_SELECT,
  assertApplicable,
  ictChangeAuditChanges,
  ictChangeScopeWhere,
  stateConflict,
  toIctChangeResponse,
} from './ict-integration-changes.helper';
import { IctIntegrationChangesService } from './ict-integration-changes.service';
import {
  ICT_INTEGRATION_PROVIDER_ADAPTER,
  type IctIntegrationProviderAdapter,
} from './ict-integration-provider.adapter';

/**
 * Feature 20 US-20.5 / FR-012 apply (BP-ICT-INTEGRATION-ADMIN-AC-001).
 *
 * Order inside one transaction: (1) re-read the change and the CURRENT service
 * binding under tenant AND leaf AND id; (2) refuse without an approving review
 * by a different reviewer with evidence (422 REVIEWER_REQUIRED) or when the
 * reviewed account/environment differs from the proposal or the current
 * service binding (422 STALE_BINDING); (3) compare-and-set approved -> applied;
 * (4) audit fact; (5) the provider adapter, last, so any refusal or failure
 * rolls the state change and the audit back. The bound adapter is disabled
 * (O-20-1), so step 5 always refuses and no configuration effect occurs.
 */
@Injectable()
export class IctIntegrationApplyService {
  private readonly logger = new Logger(IctIntegrationApplyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly changes: IctIntegrationChangesService,
    @Inject(ICT_INTEGRATION_PROVIDER_ADAPTER)
    private readonly provider: IctIntegrationProviderAdapter,
  ) {}

  async apply(
    scope: IctAdminScope,
    changeId: string,
    dto: IctIntegrationChangeApplyDto,
  ): Promise<IctIntegrationChangeResponseDto> {
    const located = await this.prisma.ict_integration_changes.findFirst({
      where: ictChangeScopeWhere(scope, changeId),
      select: { organization_id: true },
    });
    if (!located) throw ictNotFound();
    const organizationId = located.organization_id;
    const where = {
      ...ictChangeScopeWhere(scope, changeId),
      organization_id: organizationId,
    };
    return runIctIntent(
      this.prisma,
      {
        tenantId: scope.tenantId,
        organizationId,
        actorId: scope.actorId,
        intentId: dto.intent_id,
        operation: 'ict.integration.apply',
        digest: ictSemanticDigest({ ...dto, change_id: changeId }),
      },
      async (tx) => {
        const change = await tx.ict_integration_changes.findFirst({
          where,
          select: ICT_CHANGE_SELECT,
        });
        if (!change) throw ictNotFound();
        const service = await tx.ict_service_records.findFirst({
          where: {
            id: change.service_id,
            tenant_id: scope.tenantId,
            organization_id: organizationId,
          },
          select: { provider_account_ref: true, environment: true },
        });
        assertApplicable(
          change,
          service ?? { provider_account_ref: null, environment: null },
          dto.version,
        );
        const moved = await tx.ict_integration_changes.updateMany({
          where: { ...where, state: 'approved', version: dto.version },
          data: {
            state: 'applied',
            applied_by: scope.actorId,
            applied_at: new Date(),
            version: { increment: 1 },
          },
        });
        if (moved.count !== 1) throw stateConflict();
        await this.audit.logAwait(
          {
            tenantId: scope.tenantId,
            userId: scope.actorId,
            action: 'UPDATE',
            resourceType: 'ict_integration_change',
            resourceId: change.id,
            schoolId: organizationId,
            changes: ictChangeAuditChanges(
              'apply',
              'applied',
              change.version + 1,
              change.service_id,
            ),
          },
          { tx },
        );
        const outcome = await this.provider.applyConfiguration({
          tenantId: scope.tenantId,
          organizationId,
          changeId: change.id,
          providerAccountRef: change.provider_account_ref,
          environment: change.environment,
          configurationRef: change.configuration_ref,
        });
        if (outcome.outcome !== 'APPLIED') {
          this.logger.warn(
            'ict_integration_apply_refused_total{reason=PROVIDER_EFFECT_DISABLED}',
          );
          throw new DomainException(
            ErrorCode.ICT_INTEGRATION_EFFECT_DISABLED,
            'No provider configuration can be applied through the product.',
          );
        }
        const row = await tx.ict_integration_changes.update({
          where: {
            id: change.id,
            tenant_id: scope.tenantId,
            organization_id: organizationId,
          },
          data: { provider_receipt_ref: outcome.providerReceiptRef },
          select: ICT_CHANGE_SELECT,
        });
        return { resourceId: row.id, result: toIctChangeResponse(row) };
      },
      (id) => this.changes.findOne(scope, id),
    );
  }
}
