import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { refuseOnHistoryGuard } from '../common/history-guard-refusal.helper';
import {
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { apiProviderObservabilityGrantRoles } from '../common/capabilities/api-provider-observability.capabilities';
import type { ApiProviderObservabilityReconcileDto } from './dto/provider-callback.dto';
import {
  RECEIPT_SELECT,
  RECONCILABLE_STATES,
  readReceiptInTx,
  receiptChanged,
  receiptNotFound,
  receiptSchoolWhere,
} from './provider-callback-reconciliation.helper';

/**
 * Feature 55 FR-005 - tenant-scoped receipt read and operator reconciliation.
 *
 * Capabilities `provider.callback.receipt.read` / `.reconcile` are granted to
 * no role yet (OWNER-GRANT-001), so both answer 403 until a reviewed grant.
 * Every query carries tenant_id AND the caller's school scope. Reconciling
 * records an outcome only: it never applies or replays a provider effect.
 */
@Injectable()
export class ProviderCallbackReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async getReceipt(tenantId: string, actorId: string, id: string) {
    const scope = await this.scope(
      tenantId,
      actorId,
      'provider.callback.receipt.read',
    );
    const receipt = await this.prisma.provider_callback_receipts.findFirst({
      where: { id, tenant_id: tenantId, ...receiptSchoolWhere(scope) },
      select: RECEIPT_SELECT,
    });
    if (!receipt) throw receiptNotFound();
    const open = await this.prisma.provider_callback_reconciliations.count({
      where: {
        receipt_id: id,
        tenant_id: tenantId,
        outcome: null,
        ...receiptSchoolWhere(scope),
      },
    });
    return {
      ...receipt,
      received_at: receipt.received_at.toISOString(),
      open_reconciliations: open,
    };
  }

  async reconcile(
    tenantId: string,
    actorId: string,
    id: string,
    dto: ApiProviderObservabilityReconcileDto,
  ) {
    const scope = await this.scope(
      tenantId,
      actorId,
      'provider.callback.reconcile',
    );
    return this.prisma.$transaction(async (tx) => {
      const prior = await tx.provider_callback_reconciliations.findFirst({
        where: {
          tenant_id: tenantId,
          intent_id: dto.intent_id,
          ...receiptSchoolWhere(scope),
        },
        select: { receipt_id: true, outcome: true },
      });
      if (prior) {
        if (prior.receipt_id !== id || prior.outcome !== dto.outcome) {
          // Same code the shared IdempotencyInterceptor emits.
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
            message:
              'intent_id is already bound to a different reconciliation.',
          });
        }
        return readReceiptInTx(tx, tenantId, scope, id);
      }
      const receipt = await tx.provider_callback_receipts.findFirst({
        where: { id, tenant_id: tenantId, ...receiptSchoolWhere(scope) },
        select: { id: true, state: true, version: true, organization_id: true },
      });
      if (!receipt) throw receiptNotFound();
      if (
        receipt.version !== dto.base_version ||
        !RECONCILABLE_STATES.includes(receipt.state)
      ) {
        throw new DomainException(
          ErrorCode.PROVIDER_CALLBACK_RECEIPT_STALE,
          'Receipt changed or is no longer reconcilable; reload and retry',
        );
      }
      // Both writes are guarded history (gate [73]): a refusal by the database
      // guard is the declared stale-receipt error, never an unmapped 500.
      const updated = await refuseOnHistoryGuard(
        tx.provider_callback_receipts.updateMany({
          where: {
            id,
            tenant_id: tenantId,
            version: dto.base_version,
            ...receiptSchoolWhere(scope),
          },
          data: { state: dto.outcome, version: { increment: 1 } },
        }),
        'provider_callback_receipts',
        receiptChanged,
      );
      if (updated.count !== 1) throw receiptChanged();
      await refuseOnHistoryGuard(
        tx.provider_callback_reconciliations.updateMany({
          where: {
            receipt_id: id,
            tenant_id: tenantId,
            outcome: null,
            ...receiptSchoolWhere(scope),
          },
          data: { outcome: dto.outcome, actor_id: actorId },
        }),
        'provider_callback_reconciliations',
        receiptChanged,
      );
      await tx.provider_callback_reconciliations.create({
        data: {
          tenant_id: tenantId,
          organization_id: receipt.organization_id,
          receipt_id: id,
          kind: 'OPERATOR',
          outcome: dto.outcome,
          reason: dto.reason,
          actor_id: actorId,
          intent_id: dto.intent_id,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          school_id: receipt.organization_id,
          user_id: actorId,
          action: 'provider.callback.reconciled',
          resource_type: 'provider_callback_receipt',
          resource_id: id,
          changes: { outcome: dto.outcome, base_version: dto.base_version },
          status: 'success',
        },
      });
      return readReceiptInTx(tx, tenantId, scope, id);
    });
  }

  private scope(
    tenantId: string,
    actorId: string,
    capability:
      'provider.callback.receipt.read' | 'provider.callback.reconcile',
  ): Promise<ActorOrganizationScope> {
    return resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorId,
      apiProviderObservabilityGrantRoles(capability),
    );
  }

  /** Explicit school predicate; tenant-level receipts need tenant-wide scope. */
}
