import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditRequired } from './required-invoice-credit.helper';

type Tx = Prisma.TransactionClient;
type MetadataRecord = Record<string, unknown>;

export type OverpaymentCorrectionAllocation = {
  invoiceId: string;
  invoiceAmount: number; // justified: exact cents from server-owned metadata
  creditNoteId: string | null;
  creditNoteAmount: number; // justified: exact cents from server-owned metadata
};

const isRecord = (value: unknown): value is MetadataRecord =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const hasOwn = (value: MetadataRecord, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);
const positiveCents = (value: unknown): number | null => {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || value.trim() === '')
  ) {
    return null;
  }
  const amount = Number(value);
  const cents = Math.round(amount * 100);
  return Number.isFinite(amount) &&
    amount > 0 &&
    Number.isSafeInteger(cents) &&
    amount === cents / 100
    ? cents
    : null;
};
const invalid = (): never => {
  throw new BadRequestException(
    'Payment overpayment allocation metadata is inconsistent',
  );
};

/** Strictly read the invoice + originating-surplus destinations of a payment. */
export function readOverpaymentCorrectionAllocation(
  metadata: unknown,
  paymentAmount: number, // justified: Decimal converted by the correction caller
  scalarInvoiceId: string | null,
): OverpaymentCorrectionAllocation | null {
  const root = isRecord(metadata) ? metadata : {};
  if (!hasOwn(root, 'overpayment_allocation')) return null;
  const raw = root.overpayment_allocation;
  if (!isRecord(raw)) return invalid();

  const invoiceId = raw.invoice_id;
  const invoiceCents = positiveCents(raw.invoice_amount);
  const creditNoteId = raw.credit_note_id;
  const creditCents = positiveCents(raw.credit_note_amount);
  const paymentCents = positiveCents(paymentAmount);
  if (
    typeof invoiceId !== 'string' ||
    !invoiceId ||
    invoiceId !== scalarInvoiceId ||
    invoiceCents === null ||
    creditCents === null ||
    (creditNoteId !== null &&
      (typeof creditNoteId !== 'string' || !creditNoteId)) ||
    paymentCents === null ||
    invoiceCents + creditCents !== paymentCents
  ) {
    return invalid();
  }

  const splits = root.invoice_allocations;
  if (!Array.isArray(splits) || splits.length !== 1) return invalid();
  const split: unknown = splits[0];
  if (
    !isRecord(split) ||
    split.invoice_id !== invoiceId ||
    positiveCents(split.amount) !== invoiceCents
  ) {
    return invalid();
  }
  return {
    invoiceId,
    invoiceAmount: invoiceCents / 100,
    creditNoteId,
    creditNoteAmount: creditCents / 100,
  };
}

/**
 * Remove both ledger assets created by overpayment reconciliation. The credit
 * note must still be wholly unspent; claim it first so a spent note cannot
 * partially reverse the invoice before the correction fails. The caller wraps
 * this and the payment update in one transaction.
 */
export async function reverseOverpaymentForCorrection(
  tx: Tx,
  tenantId: string,
  allocation: OverpaymentCorrectionAllocation,
): Promise<void> {
  if (allocation.creditNoteId) {
    const voided = await tx.credit_notes.updateMany({
      where: {
        id: allocation.creditNoteId,
        tenant_id: tenantId,
        refund_id: null,
        amount: allocation.creditNoteAmount,
        remaining_balance: allocation.creditNoteAmount,
        status: 'active',
        deleted_at: null,
      },
      data: {
        remaining_balance: 0,
        status: 'used',
        updated_at: new Date(),
      },
    });
    if (voided.count !== 1) {
      throw new BadRequestException(
        'Originating overpayment credit is missing or already spent',
      );
    }
  }
  await creditRequired(
    tx,
    tenantId,
    allocation.invoiceId,
    -allocation.invoiceAmount,
  );
}
