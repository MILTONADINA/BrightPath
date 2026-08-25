import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditRequired } from './required-invoice-credit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  paymentOrganizationSql,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';

const COMPLETABLE_RECEIPT_STATES = ['pending', 'verified'] as const;

/** Claim one intake-state receipt and credit its linked invoice exactly once. */
export async function completeReceipt(
  tx: Prisma.TransactionClient,
  tenantId: string,
  receiptId: string,
  notesPatch: { notes?: string },
  actorScope?: ActorOrganizationScope,
): Promise<{ changed: boolean; previousStatus: string | null }> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT p.id FROM payments p
    WHERE p.id = ${receiptId}::uuid
      AND p.tenant_id = ${tenantId}::uuid
      AND p.deleted_at IS NULL
      ${paymentOrganizationSql(actorScope)}
    FOR UPDATE
  `);
  if (!locked.length) throw new NotFoundException('Receipt not found');
  const receipt = await tx.payments.findFirst({
    where: {
      id: receiptId,
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope),
    },
    select: { status: true, invoice_id: true, amount: true },
  });
  if (!receipt) throw new NotFoundException('Receipt not found');
  if (receipt.status === 'completed') {
    return { changed: false, previousStatus: receipt.status };
  }
  if (
    !COMPLETABLE_RECEIPT_STATES.includes(
      receipt.status as (typeof COMPLETABLE_RECEIPT_STATES)[number],
    )
  ) {
    throw new ConflictException(
      `Receipt in ${receipt.status ?? 'unknown'} status cannot be completed`,
    );
  }

  const claimed = await tx.payments.updateMany({
    where: {
      id: receiptId,
      tenant_id: tenantId,
      deleted_at: null,
      status: receipt.status ?? undefined,
    },
    data: { status: 'completed', ...notesPatch, updated_at: new Date() },
  });
  if (claimed.count === 0) {
    const current = await tx.payments.findFirst({
      where: { id: receiptId, tenant_id: tenantId, deleted_at: null },
      select: { status: true },
    });
    if (current?.status === 'completed') {
      return { changed: false, previousStatus: receipt.status };
    }
    throw new ConflictException(
      `Receipt changed to ${current?.status ?? 'unavailable'} while completing`,
    );
  }
  if (receipt.invoice_id) {
    await creditRequired(tx, tenantId, receipt.invoice_id, receipt.amount);
  }
  return { changed: true, previousStatus: receipt.status };
}
