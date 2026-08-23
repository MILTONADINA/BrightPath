import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

const toCents = (value: unknown): number | null => {
  try {
    const cents = new Prisma.Decimal(value as Prisma.Decimal.Value).times(100);
    if (
      !cents.isInteger() ||
      cents.abs().greaterThan(Number.MAX_SAFE_INTEGER)
    ) {
      return null;
    }
    return cents.toNumber();
  } catch {
    return null;
  }
};

const metadataRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * Finish an overpayment claim and persist its two ledger destinations together:
 * the share credited to the invoice and the surplus represented by the credit
 * note. A later refund can then reverse both exact assets atomically.
 *
 * The engine settles the candidate with the smallest REMAINING BALANCE and
 * issues a credit note for the surplus. Using the raw total over-applies an
 * already-partially-paid invoice (validateReconcileAmount throws) and would
 * over-state the credit-note remainder (R13-02).
 *
 * Idempotency: if the payment was ALREADY reconciled (invoice_id set, so the
 * claim applied nothing), the engine must not mint a fresh credit note. Without
 * this, a payment left non-completed by a prior overpayment run is re-processed
 * by auto-match and fabricates spendable credit repeatedly.
 */
export async function completeOverpaymentReconciliation(
  tx: Tx,
  args: {
    payment: { id: string; amount: unknown };
    tenantId: string;
    invoiceId: string;
    invoiceAmount: Prisma.Decimal.Value;
    creditNote: {
      id: string | null;
      amount: Prisma.Decimal.Value;
    };
  },
): Promise<void> {
  const paymentCents = toCents(args.payment.amount);
  const invoiceCents = toCents(args.invoiceAmount);
  const creditCents = toCents(args.creditNote.amount);
  if (
    paymentCents === null ||
    invoiceCents === null ||
    creditCents === null ||
    invoiceCents <= 0 ||
    creditCents <= 0 ||
    invoiceCents + creditCents !== paymentCents
  ) {
    throw new ConflictException(
      `Payment ${args.payment.id} has an inconsistent overpayment allocation`,
    );
  }

  const current = await tx.payments.findFirst({
    where: {
      id: args.payment.id,
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      deleted_at: null,
    },
    select: { metadata: true },
  });
  if (!current) {
    throw new ConflictException(
      `Payment ${args.payment.id} changed while reconciliation was completing; no ledger changes were applied`,
    );
  }
  const metadata = metadataRecord(current.metadata);
  const completed = await tx.payments.updateMany({
    where: {
      id: args.payment.id,
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      deleted_at: null,
    },
    data: {
      status: 'completed',
      metadata: {
        ...metadata,
        invoice_allocations: [
          {
            invoice_id: args.invoiceId,
            amount: new Prisma.Decimal(invoiceCents).dividedBy(100).toFixed(2),
          },
        ],
        overpayment_allocation: {
          invoice_id: args.invoiceId,
          invoice_amount: new Prisma.Decimal(invoiceCents)
            .dividedBy(100)
            .toFixed(2),
          credit_note_id: args.creditNote.id,
          credit_note_amount: new Prisma.Decimal(creditCents)
            .dividedBy(100)
            .toFixed(2),
        },
      },
    },
  });
  if (completed.count !== 1) {
    throw new ConflictException(
      `Payment ${args.payment.id} changed while reconciliation was completing; no ledger changes were applied`,
    );
  }
}
