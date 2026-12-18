import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type ActorOrganizationScope } from '../common/organization-scope.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import {
  assertStockItemOperable,
  lockStockItem,
  type StockItemRow,
} from './asset-stock-item.helper';
import { assertWithdrawalFits } from './asset-stock-movement.helper';
import { refreshStockProjection } from './asset-stock-reconciliation.helper';
import { withNegativeAttemptSignal } from './asset-stock-signals.helper';
import { assertNotIssuingExpiredStock } from './asset-stock-expiry.helper';

export interface StoreTransactionInput {
  /** Stable client operation id (FR-010); one movement per (tenant, intent). */
  intent_id: string;
  item_id: string;
  type: string;
  quantity: number;
  reason?: string;
  reference?: string;
}

/**
 * FR-010 (BP-BLUEPRINT-0754-001): binds the request payload to its intent. A
 * replay is judged against the payload that first carried the intent, so the
 * same intent with a different item, type, quantity, reason or reference is a
 * conflict rather than a second movement or a silent return of the first.
 */
export function storeTransactionDigest(data: StoreTransactionInput): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        data.item_id,
        data.type,
        data.quantity,
        data.reason ?? null,
        data.reference ?? null,
      ]),
    )
    .digest('hex');
}

const LEGACY_MOVEMENT_TYPE = {
  stock_in: 'RECEIPT',
  stock_out: 'ISSUE',
} as const;

/** The legacy row's reason, or a fixed label (the ledger requires one). */
function legacyReason(data: StoreTransactionInput): string {
  const reason = data.reason?.trim();
  if (reason) return reason;
  return data.type === 'stock_out' ? 'Store issue' : 'Store receipt';
}

/**
 * FR-009/FR-011: the legacy receipt/issue path no longer adds to or subtracts
 * from `store_items.current_quantity`. It appends one signed stock_movements
 * row under the same intent_id (RECEIPT +q / ISSUE -q, ON_HAND, the item's own
 * unit), then rewrites the projection from the ledger sum, in one transaction.
 */
async function appendLegacyMovement(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  item: StockItemRow,
  data: StoreTransactionInput,
  digest: string,
): Promise<void> {
  const unit = item.unit ?? '';
  assertStockItemOperable(item, unit);
  const type =
    LEGACY_MOVEMENT_TYPE[data.type as keyof typeof LEGACY_MOVEMENT_TYPE];
  if (!type) {
    throw new BadRequestException('type must be stock_in or stock_out');
  }
  const quantity = new Prisma.Decimal(data.quantity);
  const signed = type === 'ISSUE' ? quantity.negated() : quantity;
  if (signed.isNegative()) {
    await withNegativeAttemptSignal('asset.stores.transaction', item.id, () =>
      assertWithdrawalFits(tx, tenantId, item, 'ON_HAND', signed),
    );
    await assertNotIssuingExpiredStock(tx, tenantId, item, {
      type,
      bucket: 'ON_HAND',
      quantity: signed,
    });
  }
  const movement = await tx.stock_movements.create({
    data: {
      tenant_id: tenantId,
      organization_id: item.organization_id,
      item_id: item.id,
      intent_id: data.intent_id,
      intent_digest: `legacy-store-transaction:${digest}`,
      movement_type: type,
      bucket: 'ON_HAND',
      quantity: signed,
      unit,
      source_ref: data.reference ?? null,
      reason: legacyReason(data),
      created_by: userId,
    },
  });
  await refreshStockProjection(tx, tenantId, item.organization_id, item.id);
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      school_id: item.organization_id,
      user_id: userId,
      action: 'CREATE',
      resource_type: 'StockMovement',
      resource_id: movement.id,
      changes: {
        event: 'asset.stock.movement.appended',
        source: 'store_transactions',
        type,
        bucket: 'ON_HAND',
        quantity: signed.toString(),
        unit,
      },
      status: 'success',
    },
  });
}

/**
 * Single authoritative atomic path for a legacy store stock movement. The item
 * is locked inside the caller's tenant and school scope (FOR UPDATE; outside
 * the scope it is a 404, the cross-tenant write IDOR guard). A withdrawal is
 * checked against the ledger balance, not the stored projection, so concurrent
 * callers cannot over-issue (TOCTOU) and held stock stays protected.
 *
 * Idempotency (FR-010): the movement is keyed by `intent_id`, not by the
 * free-text `reference`. A replay of a committed intent returns that movement
 * without appending again; the same intent with a changed payload, or an
 * intent already used by a ledger movement, is a 409 and creates nothing.
 */
export async function createStoreTransactionAtomic(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: StoreTransactionInput,
  scope: ActorOrganizationScope,
): Promise<Record<string, unknown>> {
  return prisma.$transaction(async (tx) => {
    const item = await lockStockItem(tx, tenantId, scope, data.item_id);

    const digest = storeTransactionDigest(data);
    const [prior] = await tx.$queryRaw<
      Array<Record<string, unknown> & { intent_digest: string }>
    >(
      Prisma.sql`
        SELECT * FROM public.store_transactions
        WHERE tenant_id = ${tenantId}::uuid AND intent_id = ${data.intent_id}::uuid
        LIMIT 1
      `,
    );
    if (prior) {
      // The digest covers the item, so a match means this exact movement on an
      // item the actor is already scoped to; it is returned without re-adjusting.
      if (prior.intent_digest !== digest) {
        throw intentReusedWithDifferentRequest('movement');
      }
      return prior;
    }
    const ledgerPrior = await tx.stock_movements.findFirst({
      where: { tenant_id: tenantId, intent_id: data.intent_id },
      select: { id: true },
    });
    if (ledgerPrior) throw intentReusedWithDifferentRequest('movement');

    await appendLegacyMovement(tx, tenantId, userId, item, data, digest);

    const [row] = await tx.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        INSERT INTO public.store_transactions
          (tenant_id, item_id, type, quantity, reason, reference, performed_by,
           intent_id, intent_digest)
        VALUES
          (${tenantId}::uuid, ${item.id}::uuid, ${data.type}, ${data.quantity},
           ${data.reason ?? null}, ${data.reference ?? null}, ${userId}::uuid,
           ${data.intent_id}::uuid, ${digest})
        RETURNING *
      `,
    );
    return row;
  });
}
