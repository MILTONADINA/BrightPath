import { Prisma } from '@prisma/client';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import { reverseInvoiceCreditForRefund } from './refund-invoice-reversal.helper';
import {
  appendOverpaymentDebit,
  readOverpaymentDebitLedger,
} from './overpayment-credit-debit-ledger.helper';

type Tx = Prisma.TransactionClient;
type PaymentState = {
  amount?: unknown;
  invoice_id?: string | null;
  metadata?: unknown;
};
type OverpaymentAllocation = {
  invoiceId: string;
  invoiceCents: bigint;
  creditNoteId: string | null;
  creditCents: bigint;
};
type UsedAllocation = {
  invoiceCents: bigint;
  creditCents: bigint;
};

const ALLOCATION_KEY = 'overpayment_allocation';
const STATE_KEY = 'manual_overpayment_refund';
const TOTAL_KEY = 'manual_refunded_amount';
const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const cents = (value: unknown): bigint | null => minorUnitsFromMoney(value);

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
    invoiceCents <= 0n ||
    creditCents === null ||
    creditCents <= 0n ||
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
  const debitRows = readOverpaymentDebitLedger(metadata, cap);
  if (!debitRows || debitRows.some((row) => row.kind !== 'refund')) return null;
  const exact = debitRows.reduce(
    (sum, row) => ({
      invoiceCents: sum.invoiceCents + row.invoiceCents,
      creditCents: sum.creditCents + row.creditCents,
    }),
    { invoiceCents: 0n, creditCents: 0n },
  );
  const raw = metadata[STATE_KEY];
  if (raw === undefined) {
    if (!hasOwn(metadata, TOTAL_KEY))
      return debitRows.length === 0 ? exact : null;
    const total = cents(metadata[TOTAL_KEY]);
    return total === 0n && debitRows.length === 0 ? exact : null;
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
    invoiceCents < 0n ||
    creditCents < 0n ||
    invoiceCents > cap.invoiceCents ||
    creditCents > cap.creditCents ||
    invoiceCents + creditCents !== total
  ) {
    return null;
  }
  return invoiceCents === exact.invoiceCents &&
    creditCents === exact.creditCents
    ? exact
    : null;
}

function allocate(
  invoiceCapacity: bigint,
  creditCapacity: bigint,
  requested: bigint,
): UsedAllocation | null {
  const total = invoiceCapacity + creditCapacity;
  if (requested < 0n || requested > total) {
    return null;
  }
  if (requested === 0n) return { invoiceCents: 0n, creditCents: 0n };
  const denominator = total;
  const invoiceProduct = requested * invoiceCapacity;
  const creditProduct = requested * creditCapacity;
  let invoiceCents = invoiceProduct / denominator;
  let creditCents = creditProduct / denominator;
  const left = requested - invoiceCents - creditCents;
  if (left === 1n) {
    // Largest-remainder allocation; stable invoice-first tie break.
    if (invoiceProduct % denominator >= creditProduct % denominator) {
      invoiceCents += 1n;
    } else {
      creditCents += 1n;
    }
  } else if (left !== 0n) {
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
  refundAmount: Prisma.Decimal.Value,
  sourceRefundId?: string,
): Promise<boolean | null> {
  const metadata = record(payment?.metadata) ?? {};
  if (!hasOwn(metadata, ALLOCATION_KEY)) return null;
  const cap = readAllocation(payment ?? {}, metadata);
  if (!cap) return false;
  const stripeCents = hasOwn(metadata, 'refunded_amount')
    ? cents(metadata.refunded_amount)
    : 0n;
  if (stripeCents === null || stripeCents > 0n) return false;
  const used = readUsed(metadata, cap);
  const requested = cents(refundAmount);
  if (!used || requested === null) return false;
  if (requested <= 0n) return true;
  if (!sourceRefundId) return false;

  const shares = allocate(
    cap.invoiceCents - used.invoiceCents,
    cap.creditCents - used.creditCents,
    requested,
  );
  if (!shares) return false;
  if (shares.invoiceCents > 0n) {
    const reversed = await reverseInvoiceCreditForRefund(
      tx,
      tenantId,
      cap.invoiceId,
      fixedMoneyFromMinorUnits(shares.invoiceCents),
    );
    if (!reversed) return false;
  }

  if (shares.creditCents > 0n && cap.creditNoteId) {
    const creditCap = fixedMoneyFromMinorUnits(cap.creditCents);
    const creditShare = fixedMoneyFromMinorUnits(shares.creditCents);
    const debited = await tx.credit_notes.updateMany({
      where: {
        id: cap.creditNoteId,
        tenant_id: tenantId,
        refund_id: null,
        amount: creditCap,
        remaining_balance: { gte: creditShare },
        status: 'active',
        deleted_at: null,
      },
      data: {
        remaining_balance: { decrement: creditShare },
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
        remaining_balance: '0.00',
        deleted_at: null,
      },
      data: { status: 'used', updated_at: new Date() },
    });
  }

  if (payment) {
    const exactMetadata = appendOverpaymentDebit(metadata, cap, {
      kind: 'refund',
      sourceId: sourceRefundId,
      invoiceCents: shares.invoiceCents,
      creditCents: shares.creditCents,
    });
    if (!exactMetadata) return false;
    payment.metadata = {
      ...exactMetadata,
      [STATE_KEY]: {
        invoice_amount: fixedMoneyFromMinorUnits(
          used.invoiceCents + shares.invoiceCents,
        ),
        credit_note_amount: fixedMoneyFromMinorUnits(
          used.creditCents + shares.creditCents,
        ),
      },
    };
  }
  return true;
}
