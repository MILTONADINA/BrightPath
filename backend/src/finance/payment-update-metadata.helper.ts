import { BadRequestException } from '@nestjs/common';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

type MetadataRecord = Record<string, unknown>;
export type StrictInvoiceAllocation = { invoice_id: string; amount: string };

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
  return minorUnitsFromMoney(value) === 0n;
}

function unsafeRefundState(metadata: MetadataRecord): boolean {
  for (const key of ['manual_refunded_amount', 'refunded_amount'] as const) {
    if (hasOwn(metadata, key) && !isExplicitZero(metadata[key])) return true;
  }
  if (!hasOwn(metadata, 'manual_refund_allocations')) return false;
  const exact = metadata.manual_refund_allocations;
  return !Array.isArray(exact) || exact.length > 0;
}

function positiveExactCents(value: unknown): bigint | null {
  const cents = minorUnitsFromMoney(value);
  return cents !== null && cents > 0n ? cents : null;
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
  paymentAmount: unknown,
  scalarInvoiceId: string | null,
): StrictInvoiceAllocation[] {
  const record = isRecord(metadata) ? metadata : {};
  if (!hasOwn(record, 'invoice_allocations')) return [];
  const raw = record.invoice_allocations;
  if (!Array.isArray(raw)) return invalidAllocations();
  if (raw.length === 0) return [];

  const seen = new Set<string>();
  const parsed: StrictInvoiceAllocation[] = [];
  let totalCents = 0n;
  for (const value of raw) {
    if (!isRecord(value)) return invalidAllocations();
    const invoiceId = value.invoice_id;
    const cents = positiveExactCents(value.amount);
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
    parsed.push({
      invoice_id: invoiceId,
      amount: fixedMoneyFromMinorUnits(cents),
    });
  }

  const paymentCents = positiveExactCents(paymentAmount);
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
  newAmount: string;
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
