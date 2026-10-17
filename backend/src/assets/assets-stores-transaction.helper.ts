import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type ActorOrganizationScope } from '../common/organization-scope.helper';
import { storeWriteScopeSql } from './assets-stores-scope.helper';

export interface StoreTransactionInput {
  item_id: string;
  type: string;
  quantity: number;
  reason?: string;
  reference?: string;
}

/**
 * Single authoritative atomic path for a store stock movement. Re-reads the
 * item's on-hand quantity inside a $transaction (FOR UPDATE), validates a
 * stock_out against available quantity, then decrements (stock_out) /
 * increments (stock_in) on-hand and writes the transaction row together so a
 * concurrent caller can't over-issue or leave on-hand stale (TOCTOU). The
 * tenant-scoped re-read is also the cross-tenant write IDOR guard (empty -> 404).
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

    // Idempotency: a client-supplied `reference` (e.g. a GRN number) is the
    // natural idempotency key. The FOR UPDATE lock above serialises concurrent
    // movements for this item, so a double-click / timeout-retry with the same
    // reference sees the first request's already-committed transaction row here
    // and returns it WITHOUT re-adjusting current_quantity (which would silently
    // drift inventory by applying the movement twice).
    //
    // `reference` is free text a storekeeper types, NOT a generated key, so the
    // match is BOUNDED: same quantity AND inside a short retry window. A
    // recurring PO/delivery number reused weeks later is a genuine second
    // movement and must still adjust stock — matching it would silently swallow
    // the delivery behind a 201.
    if (data.reference) {
      const [existing] = await tx.$queryRaw<Array<Record<string, unknown>>>(
        Prisma.sql`
          SELECT * FROM public.store_transactions
          WHERE tenant_id = ${tenantId}::uuid
            AND item_id = ${data.item_id}::uuid
            AND type = ${data.type}
            AND reference = ${data.reference}
            AND quantity = ${data.quantity}
            AND created_at > now() - interval '10 minutes'
          ORDER BY created_at DESC
          LIMIT 1
        `,
      );
      if (existing) return existing;

      // Same reference inside the window but a DIFFERENT quantity: this is not
      // a retry of the previous request, it is the same label reused for a
      // different movement. Refuse loudly rather than guess which one the
      // storekeeper meant — either outcome silently misstates inventory.
      const [clash] = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
          SELECT id FROM public.store_transactions
          WHERE tenant_id = ${tenantId}::uuid
            AND item_id = ${data.item_id}::uuid
            AND type = ${data.type}
            AND reference = ${data.reference}
            AND quantity <> ${data.quantity}
            AND created_at > now() - interval '10 minutes'
          LIMIT 1
        `,
      );
      if (clash)
        throw new ConflictException(
          'reference already used for a different movement on this item — use a distinct reference',
        );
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
          (tenant_id, item_id, type, quantity, reason, reference, performed_by)
        VALUES
          (${tenantId}::uuid, ${data.item_id}::uuid, ${data.type}, ${data.quantity},
           ${data.reason ?? null}, ${data.reference ?? null}, ${userId}::uuid)
        RETURNING *
      `,
    );
    return row;
  });
}
