import { createHash } from 'node:crypto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type ActorOrganizationScope } from '../common/organization-scope.helper';
import { storeWriteScopeSql } from './assets-stores-scope.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';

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

/**
 * Single authoritative atomic path for a store stock movement. Re-reads the
 * item's on-hand quantity inside a $transaction (FOR UPDATE), validates a
 * stock_out against available quantity, then decrements (stock_out) /
 * increments (stock_in) on-hand and writes the transaction row together so a
 * concurrent caller can't over-issue or leave on-hand stale (TOCTOU). The
 * tenant-scoped re-read is also the cross-tenant write IDOR guard (empty -> 404).
 *
 * Idempotency (FR-010): the movement is keyed by `intent_id`, not by the
 * free-text `reference`. A replay of a committed intent returns that movement
 * without touching on-hand again; the same intent with a changed payload is a
 * 409 and creates nothing. `reference` is kept only as a note.
 */
export async function createStoreTransactionAtomic(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: StoreTransactionInput,
  scope: ActorOrganizationScope,
): Promise<Record<string, unknown>> {
  return prisma.$transaction(async (tx) => {
    const [item] = await tx.$queryRaw<
      Array<{ id: string; current_quantity: number }>
    >(
      Prisma.sql`
        SELECT id, current_quantity FROM public.store_items
        WHERE id = ${data.item_id}::uuid AND tenant_id = ${tenantId}::uuid ${storeWriteScopeSql(scope)}
        FOR UPDATE
      `,
    );
    if (!item) throw new NotFoundException('Store item not found');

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

    const onHand = Number(item.current_quantity ?? 0); // justified: bounded DECIMAL(10,2) inventory quantity used only for stock comparison, never money.
    if (data.type === 'stock_out') {
      if (onHand < data.quantity)
        throw new BadRequestException('insufficient stock');
      await tx.$executeRaw(Prisma.sql`
        UPDATE public.store_items
        SET current_quantity = current_quantity - ${data.quantity},
            updated_at = now()
        WHERE id = ${data.item_id}::uuid AND tenant_id = ${tenantId}::uuid ${storeWriteScopeSql(scope)}
      `);
    } else if (data.type === 'stock_in') {
      await tx.$executeRaw(Prisma.sql`
        UPDATE public.store_items
        SET current_quantity = current_quantity + ${data.quantity},
            updated_at = now()
        WHERE id = ${data.item_id}::uuid AND tenant_id = ${tenantId}::uuid ${storeWriteScopeSql(scope)}
      `);
    }

    const [row] = await tx.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        INSERT INTO public.store_transactions
          (tenant_id, item_id, type, quantity, reason, reference, performed_by,
           intent_id, intent_digest)
        VALUES
          (${tenantId}::uuid, ${data.item_id}::uuid, ${data.type}, ${data.quantity},
           ${data.reason ?? null}, ${data.reference ?? null}, ${userId}::uuid,
           ${data.intent_id}::uuid, ${digest})
        RETURNING *
      `,
    );
    return row;
  });
}
