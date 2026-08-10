import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditRequired } from './required-invoice-credit.helper';

const COMPLETABLE_RECEIPT_STATES = ['pending', 'verified'] as const;

/** Claim one intake-state receipt and credit its linked invoice exactly once. */
export async function completeReceipt(
  tx: Prisma.TransactionClient,
  tenantId: string,
  receiptId: string,
  receipt: {
    status: string | null;
    invoice_id: string | null;
    amount: Prisma.Decimal | number | string | null;
  },
  notesPatch: { notes?: string },
): Promise<boolean> {
  if (receipt.status === 'completed') return false;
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
    if (current?.status === 'completed') return false;
    throw new ConflictException(
      `Receipt changed to ${current?.status ?? 'unavailable'} while completing`,
    );
  }
  if (receipt.invoice_id) {
    await creditRequired(tx, tenantId, receipt.invoice_id, receipt.amount);
  }
  return true;
}
