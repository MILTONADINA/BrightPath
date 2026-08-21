import { BadRequestException } from '@nestjs/common';

type MetadataRecord = Record<string, unknown>;
export type StrictInvoiceAllocation = { invoice_id: string; amount: number }; // justified: exact cents from server-owned metadata

const isRecord = (value: unknown): value is MetadataRecord =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const hasOwn = (record: MetadataRecord, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);

function isExplicitZero(value: unknown): boolean {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || value.trim() === '')
  ) {
    return false;
  }
  const amount = Number(value);
  return Number.isFinite(amount) && amount === 0;
}

function unsafeRefundState(metadata: MetadataRecord): boolean {
  for (const key of ['manual_refunded_amount', 'refunded_amount'] as const) {
    if (hasOwn(metadata, key) && !isExplicitZero(metadata[key])) return true;
  }
  if (!hasOwn(metadata, 'manual_refund_allocations')) return false;
  const exact = metadata.manual_refund_allocations;
  return !Array.isArray(exact) || exact.length > 0;
}

function positiveSafeCents(value: unknown): number | null {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || value.trim() === '')
  ) {
    return null;
  }
  const amount = Number(value);
  const scaled = amount * 100;
  const cents = Math.round(scaled);
  return Number.isFinite(amount) &&
    amount > 0 &&
    Number.isSafeInteger(cents) &&
    amount === cents / 100
    ? cents
    : null;
}

const invalidAllocations = (): never => {
  throw new BadRequestException(
    'Payment invoice allocation metadata is inconsistent',
  );
};

export function readStrictInvoiceAllocations(
  metadata: unknown,
  // justified: the caller has already converted the payment's Decimal at the
  // service boundary; this helper only reconciles a metadata allocation map.
  paymentAmount: number, // justified: already converted at the service boundary
  scalarInvoiceId: string | null,
): StrictInvoiceAllocation[] {
  const record = isRecord(metadata) ? metadata : {};
  if (!hasOwn(record, 'invoice_allocations')) return [];
  const raw = record.invoice_allocations;
  if (!Array.isArray(raw)) return invalidAllocations();
  if (raw.length === 0) return [];

  const seen = new Set<string>();
  const parsed: StrictInvoiceAllocation[] = [];
  let totalCents = 0;
  for (const value of raw) {
    if (!isRecord(value)) return invalidAllocations();
    const invoiceId = value.invoice_id;
    const cents = positiveSafeCents(value.amount);
    if (
      typeof invoiceId !== 'string' ||
      invoiceId.trim() === '' ||
      seen.has(invoiceId) ||
      cents === null
    ) {
      return invalidAllocations();
    }
    seen.add(invoiceId);
    totalCents += cents;
    if (!Number.isSafeInteger(totalCents)) return invalidAllocations();
    parsed.push({ invoice_id: invoiceId, amount: cents / 100 });
  }

  const paymentCents = positiveSafeCents(paymentAmount);
  if (
    paymentCents === null ||
    totalCents !== paymentCents ||
    parsed[0].invoice_id !== scalarInvoiceId
  ) {
    return invalidAllocations();
  }
  return parsed;
}

export function assertNoRefundMetadataForLedgerChange(metadata: unknown): void {
  const record = isRecord(metadata) ? metadata : {};
  if (unsafeRefundState(record)) {
    throw new BadRequestException(
      'Payment ledger fields cannot change after refund activity',
    );
  }
}

export function preparePaymentMetadataUpdate(args: {
  existingMetadata: unknown;
  requestedMetadata: unknown;
  rewriteAllocations: boolean;
  removeOverpaymentAllocation: boolean;
  newCredits: boolean;
  newInvoiceId: string | null;
  newAmount: number; // justified: already-converted allocation delta
}): MetadataRecord | undefined {
  const existing = isRecord(args.existingMetadata) ? args.existingMetadata : {};
  if (args.requestedMetadata !== undefined) {
    if (!isRecord(args.requestedMetadata)) {
      throw new BadRequestException('Payment metadata must be an object');
    }
    if (Object.keys(args.requestedMetadata).length > 0) {
      throw new BadRequestException(
        'Payment metadata is server-managed; PATCH metadata must be empty',
      );
    }
  }

  if (!args.rewriteAllocations && !args.removeOverpaymentAllocation) {
    return undefined;
  }

  const merged = { ...existing };
  if (args.rewriteAllocations) {
    merged.invoice_allocations =
      args.newCredits && args.newInvoiceId
        ? [{ invoice_id: args.newInvoiceId, amount: args.newAmount }]
        : [];
  }
  if (args.removeOverpaymentAllocation) {
    delete merged.overpayment_allocation;
  }
  return merged;
}
