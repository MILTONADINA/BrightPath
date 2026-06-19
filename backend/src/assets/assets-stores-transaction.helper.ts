import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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
): Promise<Record<string, unknown>> {
  return prisma.$transaction(async (tx) => {
    const [item] = await tx.$queryRaw<
      Array<{ id: string; current_quantity: number }>
    >(
      Prisma.sql`
        SELECT id, current_quantity FROM public.store_items
        WHERE id = ${data.item_id}::uuid AND tenant_id = ${tenantId}::uuid
        FOR UPDATE
      `,
    );
    if (!item) throw new NotFoundException('Store item not found');

    const onHand = Number(item.current_quantity ?? 0);
    if (data.type === 'stock_out') {
      if (onHand < data.quantity)
        throw new BadRequestException('insufficient stock');
      await tx.$executeRaw(Prisma.sql`
        UPDATE public.store_items
        SET current_quantity = current_quantity - ${data.quantity},
            updated_at = now()
        WHERE id = ${data.item_id}::uuid AND tenant_id = ${tenantId}::uuid
      `);
    } else if (data.type === 'stock_in') {
      await tx.$executeRaw(Prisma.sql`
        UPDATE public.store_items
        SET current_quantity = current_quantity + ${data.quantity},
            updated_at = now()
        WHERE id = ${data.item_id}::uuid AND tenant_id = ${tenantId}::uuid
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
