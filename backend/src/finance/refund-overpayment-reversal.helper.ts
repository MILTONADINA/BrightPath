import { Prisma } from '@prisma/client';
import { reverseInvoiceCreditForRefund } from './refund-invoice-reversal.helper';

type Tx = Prisma.TransactionClient;
type PaymentState = {
  amount?: unknown;
  invoice_id?: string | null;
  metadata?: unknown;
};
type OverpaymentAllocation = {
  invoiceId: string;
  invoiceCents: number;
  creditNoteId: string | null;
  creditCents: number;
};
type UsedAllocation = { invoiceCents: number; creditCents: number };

const ALLOCATION_KEY = 'overpayment_allocation';
const STATE_KEY = 'manual_overpayment_refund';
const TOTAL_KEY = 'manual_refunded_amount';
const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const cents = (value: unknown): number | null => {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || value.trim() === '')
  ) {
    return null;
  }
  const amount = Number(value);
  const rounded = Math.round(amount * 100);
  return Number.isFinite(amount) && Number.isSafeInteger(rounded)
    ? rounded
    : null;
};

function readAllocation(
  payment: PaymentState,
  metadata: Record<string, unknown>,
): OverpaymentAllocation | null {
  const raw = record(metadata[ALLOCATION_KEY]);
  if (!raw) return null;
  const invoiceId = raw.invoice_id;
  const invoiceCents = cents(raw.invoice_amount);
  const creditCents = cents(raw.credit_note_amount);
  const creditNoteId = raw.credit_note_id;
  const paymentCents = cents(payment.amount);
  if (
    typeof invoiceId !== 'string' ||
    !invoiceId ||
    invoiceId !== payment.invoice_id ||
    invoiceCents === null ||
    invoiceCents <= 0 ||
    creditCents === null ||
    creditCents <= 0 ||
    (creditNoteId !== null &&
      (typeof creditNoteId !== 'string' || !creditNoteId)) ||
    paymentCents === null ||
    invoiceCents + creditCents !== paymentCents
  ) {
    return null;
  }

  // The ordinary split and the overpayment record are redundant by design:
  // disagreeing server-owned metadata must fail closed instead of guessing
  // which ledger asset to debit.
  const splits = metadata.invoice_allocations;
  if (!Array.isArray(splits) || splits.length !== 1) return null;
  const split = record(splits[0]);
  if (
    !split ||
    split.invoice_id !== invoiceId ||
    cents(split.amount) !== invoiceCents
  ) {
    return null;
  }
  return { invoiceId, invoiceCents, creditNoteId, creditCents };
}

function readUsed(
  metadata: Record<string, unknown>,
  cap: OverpaymentAllocation,
): UsedAllocation | null {
  const raw = metadata[STATE_KEY];
  if (raw === undefined) {
    if (!hasOwn(metadata, TOTAL_KEY)) {
      return { invoiceCents: 0, creditCents: 0 };
    }
    const total = cents(metadata[TOTAL_KEY]);
    return total === 0 ? { invoiceCents: 0, creditCents: 0 } : null;
  }
  const state = record(raw);
  if (!state || !hasOwn(metadata, TOTAL_KEY)) return null;
  const invoiceCents = cents(state.invoice_amount);
  const creditCents = cents(state.credit_note_amount);
  const total = cents(metadata[TOTAL_KEY]);
  if (
    invoiceCents === null ||
    creditCents === null ||
    total === null ||
    invoiceCents < 0 ||
    creditCents < 0 ||
    invoiceCents > cap.invoiceCents ||
    creditCents > cap.creditCents ||
    invoiceCents + creditCents !== total
  ) {
    return null;
  }
  return { invoiceCents, creditCents };
}

function allocate(
  invoiceCapacity: number,
  creditCapacity: number,
  requested: number,
): UsedAllocation | null {
  const total = invoiceCapacity + creditCapacity;
  if (
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(requested) ||
    requested < 0 ||
    requested > total
  ) {
    return null;
  }
  if (requested === 0) return { invoiceCents: 0, creditCents: 0 };
  const denominator = BigInt(total);
  const invoiceProduct = BigInt(requested) * BigInt(invoiceCapacity);
  const creditProduct = BigInt(requested) * BigInt(creditCapacity);
  let invoiceCents = Number(invoiceProduct / denominator);
  let creditCents = Number(creditProduct / denominator);
  const left = requested - invoiceCents - creditCents;
  if (left === 1) {
    // Largest-remainder allocation; stable invoice-first tie break.
    if (invoiceProduct % denominator >= creditProduct % denominator) {
      invoiceCents += 1;
    } else {
      creditCents += 1;
    }
  } else if (left !== 0) {
    return null;
  }
  return { invoiceCents, creditCents };
}

/**
 * Reverse an overpayment refund across the invoice and its originating surplus
 * credit note. Returns null when the payment is not an overpayment allocation,
 * allowing the caller to use its ordinary single/multi-invoice path.
 */
export async function reverseOverpaymentRefund(
  tx: Tx,
  tenantId: string,
  payment: PaymentState | null | undefined,
  refundAmount: number, // justified: caller-rounded Decimal refund represented in cents below
): Promise<boolean | null> {
  const metadata = record(payment?.metadata) ?? {};
  if (!hasOwn(metadata, ALLOCATION_KEY)) return null;
  const cap = readAllocation(payment ?? {}, metadata);
  if (!cap) return false;
  const stripeCents = hasOwn(metadata, 'refunded_amount')
    ? cents(metadata.refunded_amount)
    : 0;
  if (stripeCents === null || stripeCents > 0) return false;
  const used = readUsed(metadata, cap);
  const requested = cents(refundAmount);
  if (!used || requested === null) return false;
  if (requested <= 0) return true;

  const shares = allocate(
    cap.invoiceCents - used.invoiceCents,
    cap.creditCents - used.creditCents,
    requested,
  );
  if (!shares) return false;
  if (shares.invoiceCents > 0) {
    const reversed = await reverseInvoiceCreditForRefund(
      tx,
      tenantId,
      cap.invoiceId,
      shares.invoiceCents / 100,
    );
    if (!reversed) return false;
  }

  if (shares.creditCents > 0 && cap.creditNoteId) {
    const debited = await tx.credit_notes.updateMany({
      where: {
        id: cap.creditNoteId,
        tenant_id: tenantId,
        refund_id: null,
        amount: cap.creditCents / 100,
        remaining_balance: { gte: shares.creditCents / 100 },
        status: 'active',
        deleted_at: null,
      },
      data: {
        remaining_balance: { decrement: shares.creditCents / 100 },
        updated_at: new Date(),
      },
    });
    if (debited.count !== 1) return false;
    await tx.credit_notes.updateMany({
      where: {
        id: cap.creditNoteId,
        tenant_id: tenantId,
        refund_id: null,
        status: 'active',
        remaining_balance: 0,
        deleted_at: null,
      },
      data: { status: 'used', updated_at: new Date() },
    });
  }

  if (payment) {
    payment.metadata = {
      ...metadata,
      [STATE_KEY]: {
        invoice_amount: (used.invoiceCents + shares.invoiceCents) / 100,
        credit_note_amount: (used.creditCents + shares.creditCents) / 100,
      },
    };
  }
  return true;
}
