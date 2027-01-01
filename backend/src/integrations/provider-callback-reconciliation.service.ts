import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { ApiProviderObservabilityReconcileDto } from './dto/provider-callback.dto';
import type { ApiProviderObservabilityReceiptListQueryDto } from './dto/provider-callback-list.dto';
import {
  RECEIPT_SELECT,
  receiptNotFound,
  receiptSchoolWhere,
} from './provider-callback-reconciliation.helper';
import { listReceipts } from './provider-callback-receipt-list.helper';
import { reconcileInTx } from './provider-callback-reconcile.helper';

/**
 * Feature 55 FR-005 - tenant-scoped receipt read and operator reconciliation.
 *
 * The route guard admits a holder of `provider.callback.receipt.read` /
 * `.reconcile` and hands over the schools where it is held. Every query carries
 * tenant_id AND that school scope. Reconciling
 * records an outcome only: it never applies or replays a provider effect.
 */
@Injectable()
export class ProviderCallbackReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async getReceipt(
    tenantId: string,
    scope: ActorOrganizationScope,
    id: string,
  ) {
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

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: ApiProviderObservabilityReceiptListQueryDto,
  ) {
    return listReceipts(this.prisma, tenantId, scope, query);
  }

  reconcile(
    tenantId: string,
    actorId: string,
    id: string,
    dto: ApiProviderObservabilityReconcileDto,
    scope: ActorOrganizationScope,
    sessionId: string | null = null,
  ) {
    return this.prisma.$transaction((tx) =>
      reconcileInTx(tx, { tenantId, actorId, id, dto, scope, sessionId }),
    );
  }
}
