import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { apiProviderObservabilityGrantRoles } from '../common/capabilities/api-provider-observability.capabilities';
import type { ApiProviderObservabilityReconcileDto } from './dto/provider-callback.dto';

const RECONCILABLE_STATES = ['RECEIVED', 'CONFLICT', 'DUPLICATE'];

const RECEIPT_SELECT = {
  id: true,
  provider_operation: true,
  contract_version: true,
  environment: true,
  state: true,
  received_at: true,
  duplicate_count: true,
  version: true,
  retained_result: true,
  organization_id: true,
} as const;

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
    const scope = await this.scope(tenantId, actorId, 'provider.callback.receipt.read');
    const receipt = await this.prisma.provider_callback_receipts.findFirst({
      where: { id, tenant_id: tenantId, ...this.schoolWhere(scope) },
      select: RECEIPT_SELECT,
    });
    if (!receipt) throw this.notFound();
    const open = await this.prisma.provider_callback_reconciliations.count({
      where: { receipt_id: id, tenant_id: tenantId, outcome: null, ...this.schoolWhere(scope) },
    });
    return { ...receipt, received_at: receipt.received_at.toISOString(), open_reconciliations: open };
  }

  async reconcile(
    tenantId: string,
    actorId: string,
    id: string,
    dto: ApiProviderObservabilityReconcileDto,
  ) {
    const scope = await this.scope(tenantId, actorId, 'provider.callback.reconcile');
    return this.prisma.$transaction(async (tx) => {
      const prior = await tx.provider_callback_reconciliations.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id, ...this.schoolWhere(scope) },
        select: { receipt_id: true, outcome: true },
      });
      if (prior) {
        if (prior.receipt_id !== id || prior.outcome !== dto.outcome) {
          // Same code the shared IdempotencyInterceptor emits.
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
            message: 'intent_id is already bound to a different reconciliation.',
          });
        }
        return this.readInTx(tx, tenantId, scope, id);
      }
      const receipt = await tx.provider_callback_receipts.findFirst({
        where: { id, tenant_id: tenantId, ...this.schoolWhere(scope) },
        select: { id: true, state: true, version: true, organization_id: true },
      });
      if (!receipt) throw this.notFound();
      if (receipt.version !== dto.base_version || !RECONCILABLE_STATES.includes(receipt.state)) {
        throw new DomainException(
          ErrorCode.PROVIDER_CALLBACK_RECEIPT_STALE,
          'Receipt changed or is no longer reconcilable; reload and retry',
        );
      }
      const updated = await tx.provider_callback_receipts.updateMany({
        where: { id, tenant_id: tenantId, version: dto.base_version, ...this.schoolWhere(scope) },
        data: { state: dto.outcome, version: { increment: 1 } },
      });
      if (updated.count !== 1) {
        throw new DomainException(ErrorCode.PROVIDER_CALLBACK_RECEIPT_STALE, 'Receipt changed; reload and retry');
      }
      await tx.provider_callback_reconciliations.updateMany({
        where: { receipt_id: id, tenant_id: tenantId, outcome: null },
        data: { outcome: dto.outcome, actor_id: actorId },
      });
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
      return this.readInTx(tx, tenantId, scope, id);
    });
  }

  private async readInTx(
    tx: Prisma.TransactionClient,
    tenantId: string,
    scope: ActorOrganizationScope,
    id: string,
  ) {
    const receipt = await tx.provider_callback_receipts.findFirst({
      where: { id, tenant_id: tenantId, ...this.schoolWhere(scope) },
      select: RECEIPT_SELECT,
    });
    if (!receipt) throw this.notFound();
    return { ...receipt, received_at: receipt.received_at.toISOString(), open_reconciliations: 0 };
  }

  private scope(
    tenantId: string,
    actorId: string,
    capability: 'provider.callback.receipt.read' | 'provider.callback.reconcile',
  ): Promise<ActorOrganizationScope> {
    return resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorId,
      apiProviderObservabilityGrantRoles(capability),
    );
  }

  /** Explicit school predicate; tenant-level receipts need tenant-wide scope. */
  private schoolWhere(scope: ActorOrganizationScope): { organization_id?: { in: string[] } } {
    return scope.tenantWide ? {} : { organization_id: { in: scope.organizationIds } };
  }

  private notFound(): DomainException {
    return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Receipt not found');
  }
}
