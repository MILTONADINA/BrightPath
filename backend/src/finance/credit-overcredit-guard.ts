import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Atomic over-credit backstop for applyCreditNote (mirrors
 * payments-invoice-guards assertNoOverCollection). The terminal-status WHERE on
 * the credit increment does not cap the applied amount against the remaining
 * balance, so a credit note larger than the outstanding amount would push
 * amount_paid past total_amount (over-credit, lost value). The increment
 * serializes on the invoice row, so re-reading AFTER the increment sees the true
 * post-write total; if a positive credit pushed paid past a positive total,
 * throw to roll the whole tx (credit decrement + application + increment) back.
 */
export async function assertNoOverCredit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
): Promise<void> {
  const post = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
    select: { amount_paid: true, total_amount: true },
  });
  const paid = new Prisma.Decimal(post?.amount_paid ?? 0);
  const total = new Prisma.Decimal(post?.total_amount ?? 0);
  if (total.greaterThan(0) && paid.greaterThan(total)) {
    throw new BadRequestException(
      `Credit note would over-credit the invoice (paid ${paid.toFixed(2)} exceeds total ${total.toFixed(2)}); reduce the applied amount to the outstanding balance.`,
    );
  }
}
