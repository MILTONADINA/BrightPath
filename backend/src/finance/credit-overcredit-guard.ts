import { BadRequestException, ConflictException } from '@nestjs/common';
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
  scopeWhere: Prisma.invoicesWhereInput = {},
): Promise<void> {
  const post = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId, ...scopeWhere },
    select: { amount_paid: true, total_amount: true },
  });
  if (!post && Object.keys(scopeWhere).length) {
    throw new ConflictException(
      `Invoice ${invoiceId} became inaccessible while the credit note was being applied; the credit note was not consumed`,
    );
  }
  const paid = new Prisma.Decimal(post?.amount_paid ?? 0);
  const total = new Prisma.Decimal(post?.total_amount ?? 0);
  // A zero-value invoice has no payable headroom either. The old
  // positive-total guard let a positive credit note turn a zero obligation
  // into a paid invoice.
  if (paid.greaterThan(total)) {
    throw new BadRequestException(
      `Credit note would over-credit the invoice (paid ${paid.toFixed(2)} exceeds total ${total.toFixed(2)}); reduce the applied amount to the outstanding balance.`,
    );
  }
}
