import { Prisma } from '@prisma/client';
import { reverseInvoiceCreditForRefund } from './refund-invoice-reversal.helper';
import { readInvoiceAllocations } from './payment-recredit';
import { reverseOverpaymentRefund } from './refund-overpayment-reversal.helper';

type Tx = Prisma.TransactionClient;
type PaymentAllocationState = {
  amount?: unknown;
  invoice_id?: string | null;
  metadata?: unknown;
};
type CentAllocation = { invoice_id: string; cents: number };
const STATE_KEY = 'manual_refund_allocations';
const TOTAL_KEY = 'manual_refunded_amount';
const hasOwn = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);
const toCents = (value: unknown): number | null => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) ? cents : null;
};
const fromCents = (value: number): number => value / 100;
const metadataCents = (value: unknown): number | null => {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || value.trim() === '')
  ) {
    return null;
  }
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? toCents(amount) : null;
};
function metadataRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function allocationCaps(metadata: unknown): CentAllocation[] | null {
  const record = metadataRecord(metadata);
  if (!hasOwn(record, 'invoice_allocations')) return [];
  const raw = record.invoice_allocations;
  if (!Array.isArray(raw)) return null;
  const allocations = readInvoiceAllocations(metadata);
  if (allocations.length !== raw.length) return null;
  const byInvoice = new Map<string, number>();
  for (const allocation of allocations) {
    const cents = toCents(allocation.amount);
    if (cents === null || cents <= 0) return null;
    if (byInvoice.has(allocation.invoice_id)) return null;
    byInvoice.set(allocation.invoice_id, cents);
  }
  const total = [...byInvoice.values()].reduce((sum, cents) => sum + cents, 0);
  if (!Number.isSafeInteger(total)) return null;
  return [...byInvoice].map(([invoice_id, cents]) => ({ invoice_id, cents }));
}
function allocateCents(
  capacities: CentAllocation[],
  requested: number,
): CentAllocation[] | null {
  if (!Number.isSafeInteger(requested)) return null;
  const total = capacities.reduce((sum, item) => sum + item.cents, 0);
  if (!Number.isSafeInteger(total)) return null;
  if (requested < 0 || requested > total) return null;
  if (requested === 0) {
    return capacities.map(({ invoice_id }) => ({ invoice_id, cents: 0 }));
  }
  const denominator = BigInt(total);
  const quotas = capacities.map((item, index) => {
    const numerator = BigInt(requested) * BigInt(item.cents);
    return {
      ...item,
      index,
      assigned: Number(numerator / denominator),
      remainder: numerator % denominator,
    };
  });
  let left = requested - quotas.reduce((sum, item) => sum + item.assigned, 0);
  const remainderOrder = [...quotas].sort((a, b) => {
    if (a.remainder === b.remainder) return a.index - b.index;
    return a.remainder > b.remainder ? -1 : 1;
  });
  for (const item of remainderOrder) {
    if (left === 0) break;
    if (item.assigned < item.cents) {
      item.assigned += 1;
      left -= 1;
    }
  }
  if (left !== 0) return null;
  return quotas.map(({ invoice_id, assigned }) => ({
    invoice_id,
    cents: assigned,
  }));
}
function usedAllocationCents(
  caps: CentAllocation[],
  metadata: Record<string, unknown>,
): CentAllocation[] | null {
  const stored = metadata[STATE_KEY];
  if (stored === undefined) {
    if (!hasOwn(metadata, TOTAL_KEY)) return allocateCents(caps, 0);
    const legacyTotal = metadataCents(metadata[TOTAL_KEY]);
    if (legacyTotal === null) return null;
    if (legacyTotal === 0) return allocateCents(caps, 0);
    // Old per-refund rounding is not reconstructable; guessing risks over-debit.
    return null;
  }
  if (!Array.isArray(stored)) return null;
  const used = new Map(caps.map((item) => [item.invoice_id, 0]));
  for (const raw of stored) {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    const invoiceId = row.invoice_id;
    const cents = metadataCents(row.amount);
    if (
      typeof invoiceId !== 'string' ||
      !used.has(invoiceId) ||
      cents === null
    ) {
      return null;
    }
    used.set(invoiceId, (used.get(invoiceId) ?? 0) + cents);
  }
  const state = caps.map((cap) => ({
    invoice_id: cap.invoice_id,
    cents: used.get(cap.invoice_id) ?? 0,
  }));
  // Stored exact state requires an explicit cumulative total; explicit zero is valid.
  const cumulative = metadataCents(metadata[TOTAL_KEY]);
  const storedTotal = state.reduce((sum, item) => sum + item.cents, 0);
  return state.some(
    (item, index) => item.cents < 0 || item.cents > caps[index].cents,
  ) ||
    cumulative === null ||
    !Number.isSafeInteger(storedTotal) ||
    storedTotal !== cumulative
    ? null
    : state;
}

export async function reverseRefundAcrossAllocations(
  tx: Tx,
  tenantId: string,
  payment: PaymentAllocationState | null | undefined,
  // justified: the refund service converts the Decimal once at its boundary
  // and passes the same number to every reversal helper.
  refundAmount: number, // justified: converted once at the refund service boundary
): Promise<boolean> {
  const amountCents = toCents(refundAmount);
  if (amountCents === null) return false;
  if (amountCents <= 0) return true;
  const overpaymentReversed = await reverseOverpaymentRefund(
    tx,
    tenantId,
    payment,
    refundAmount,
  );
  if (overpaymentReversed !== null) return overpaymentReversed;
  const metadata = metadataRecord(payment?.metadata);
  const caps = allocationCaps(metadata);
  if (!caps) return false;
  if (caps.length === 0 && hasOwn(metadata, STATE_KEY)) return false;
  if (caps.length === 0) {
    if (!payment?.invoice_id) return true;
    return reverseInvoiceCreditForRefund(
      tx,
      tenantId,
      payment.invoice_id,
      fromCents(amountCents),
    );
  }
  const stripeCents = hasOwn(metadata, 'refunded_amount')
    ? metadataCents(metadata.refunded_amount)
    : 0;
  if (stripeCents === null || stripeCents > 0) return false;
  const used = usedAllocationCents(caps, metadata);
  if (!used) return false;
  const remaining = caps.map((cap, index) => ({
    invoice_id: cap.invoice_id,
    cents: cap.cents - used[index].cents,
  }));
  const shares = allocateCents(remaining, amountCents);
  if (!shares) return false;
  for (const share of shares) {
    if (share.cents === 0) continue;
    const reversed = await reverseInvoiceCreditForRefund(
      tx,
      tenantId,
      share.invoice_id,
      fromCents(share.cents),
    );
    if (!reversed) return false;
  }
  if (payment) {
    payment.metadata = {
      ...metadata,
      [STATE_KEY]: caps
        .map((cap, index) => ({
          invoice_id: cap.invoice_id,
          amount: fromCents(
            used[index].cents +
              (shares.find((share) => share.invoice_id === cap.invoice_id)
                ?.cents ?? 0),
          ),
        }))
        .filter((item) => item.amount > 0),
    };
  }
  return true;
}
