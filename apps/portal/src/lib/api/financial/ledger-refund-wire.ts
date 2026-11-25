/**
 * FR-029 / BP-PAYMENT-REFUND-001 ledger refund wire contract.
 *
 * The delegated legacy refund routes (POST /finance/refunds,
 * /refunds/full, /refunds/:id/approve|reject|process) answer the backend's
 * FinanceLedgerRefundResponseDto, not the legacy refunds row. This module
 * parses that response exactly and builds the request body the backend accepts
 * (LegacyRefundRequestDto: a `refund_method` rail of cash | bank_transfer plus
 * its destination reference), so the portal never floats an amount and never
 * invents a status the ledger cannot hold.
 */
import { EXACT_MONEY_PATTERN, compareExactMoney } from '@/lib/exact-money';
import {
  isWireCurrency,
  isWireNonNegativeInteger,
  isWireRecord,
  isWireUuid,
} from './wire-response-validation';

export const LEDGER_REFUND_STATUSES = ['requested', 'applied', 'rejected'] as const;
export type LedgerRefundStatus = (typeof LEDGER_REFUND_STATUSES)[number];

/** The closed V1 destination vocabulary (FR-029, INV-MONEY-014). */
export const LEDGER_REFUND_DESTINATIONS = ['cash', 'bank'] as const;
export type LedgerRefundDestination = (typeof LEDGER_REFUND_DESTINATIONS)[number];

/** FinanceLedgerRefundResponseDto — every field, nothing defaulted. */
export interface LedgerRefund {
  id: string;
  kind: 'refund';
  origin: 'manual';
  settlement_id: string;
  student_id: string;
  /** Exact decimal string; never converted to a JavaScript number. */
  amount: string;
  currency: string;
  status: LedgerRefundStatus;
  destination_kind: LedgerRefundDestination;
  destination_ref: string | null;
  custody_evidence_ref: string | null;
  requested_by: string | null;
  approved_by: string | null;
  version: number;
  is_payment: false;
}

/** A response that is not exactly FinanceLedgerRefundResponseDto. */
export class LedgerRefundWireError extends Error {
  constructor(public readonly field: string) {
    super(`Ledger refund response field "${field}" does not match the FR-029 contract`);
    this.name = 'LedgerRefundWireError';
  }
}

function fail(field: string): never {
  throw new LedgerRefundWireError(field);
}

function nullableUuid(value: unknown, field: string): string | null {
  if (value === null) return null;
  return isWireUuid(value) ? value : fail(field);
}

function oneOf<T extends string>(values: readonly T[], value: unknown, field: string): T {
  return typeof value === 'string' && (values as readonly string[]).includes(value)
    ? (value as T)
    : fail(field);
}

/**
 * The ledger response amount is the backend's `Decimal(...).toFixed(2)`: a
 * non-zero decimal string with exactly two fraction digits.
 */
const LEDGER_AMOUNT = /^(?:0|[1-9]\d*)\.\d{2}$/;

export function parseLedgerRefund(value: unknown): LedgerRefund {
  if (!isWireRecord(value)) fail('refund');
  const amount = value.amount;
  if (
    typeof amount !== 'string' ||
    !LEDGER_AMOUNT.test(amount) ||
    compareExactMoney(amount, '0.00') !== 1
  ) {
    fail('amount');
  }
  if (!isWireCurrency(value.currency)) fail('currency');
  return {
    id: isWireUuid(value.id) ? value.id : fail('id'),
    kind: value.kind === 'refund' ? 'refund' : fail('kind'),
    origin: value.origin === 'manual' ? 'manual' : fail('origin'),
    settlement_id: isWireUuid(value.settlement_id) ? value.settlement_id : fail('settlement_id'),
    student_id: isWireUuid(value.student_id) ? value.student_id : fail('student_id'),
    amount,
    currency: value.currency,
    status: oneOf(LEDGER_REFUND_STATUSES, value.status, 'status'),
    destination_kind: oneOf(LEDGER_REFUND_DESTINATIONS, value.destination_kind, 'destination_kind'),
    destination_ref: value.destination_ref === null ? null : isWireUuidOrRef(value.destination_ref, 'destination_ref'),
    custody_evidence_ref:
      value.custody_evidence_ref === null ? null : isWireUuidOrRef(value.custody_evidence_ref, 'custody_evidence_ref'),
    requested_by: nullableUuid(value.requested_by, 'requested_by'),
    approved_by: nullableUuid(value.approved_by, 'approved_by'),
    version: isWireNonNegativeInteger(value.version) ? value.version : fail('version'),
    is_payment: value.is_payment === false ? false : fail('is_payment'),
  };
}

/** Destination references are free-form school references, never identifiers. */
function isWireUuidOrRef(value: unknown, field: string): string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 200
    ? value
    : fail(field);
}

// ---------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------

export interface LedgerRefundRequestInput {
  /** Legacy payments row the delegated route names (its settlement identity link). */
  paymentId: string;
  reason: string;
  destinationKind: LedgerRefundDestination;
  /** Bank only. */
  destinationRef?: string;
  /** Cash only: who paid out, and when. */
  custodyEvidenceRef?: string;
  /** Stable client operation id carried in the Idempotency-Key. */
  operationId: string;
}

export type LedgerRefundRequestField =
  | 'paymentId'
  | 'amount'
  | 'reason'
  | 'destinationRef'
  | 'custodyEvidenceRef'
  | 'operationId';

export interface LedgerRefundRequestIssue {
  field: LedgerRefundRequestField;
  message: string;
}

export const REFUND_REASON_MIN = 5;
export const REFUND_REASON_MAX = 500;
const REFERENCE_MAX = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Local checks for the parts of the request the backend can only refuse. A
 * cash refund needs custody evidence; a bank refund needs a destination
 * reference; the destination is the closed cash | bank set.
 */
export function validateLedgerRefundRequest(
  input: LedgerRefundRequestInput,
  options: { amount?: string | null } = {},
): LedgerRefundRequestIssue[] {
  const issues: LedgerRefundRequestIssue[] = [];
  if (!UUID.test(input.paymentId.trim())) {
    issues.push({ field: 'paymentId', message: 'Enter the payment ID (UUID) of the payment being refunded.' });
  }
  const amount = options.amount;
  if (amount !== undefined && amount !== null) {
    if (
      typeof amount !== 'string' ||
      !EXACT_MONEY_PATTERN.test(amount) ||
      compareExactMoney(amount, '0.00') !== 1
    ) {
      issues.push({ field: 'amount', message: 'Enter an exact refund amount above zero, for example 500.00.' });
    }
  }
  const reason = input.reason.trim();
  if (reason.length < REFUND_REASON_MIN || reason.length > REFUND_REASON_MAX) {
    issues.push({
      field: 'reason',
      message: `Give a reason of ${REFUND_REASON_MIN} to ${REFUND_REASON_MAX} characters.`,
    });
  }
  if (!(LEDGER_REFUND_DESTINATIONS as readonly string[]).includes(input.destinationKind)) {
    issues.push({ field: 'destinationRef', message: 'Choose cash or bank as the refund destination.' });
  } else if (input.destinationKind === 'cash') {
    const evidence = input.custodyEvidenceRef?.trim() ?? '';
    if (evidence.length === 0 || evidence.length > REFERENCE_MAX) {
      issues.push({
        field: 'custodyEvidenceRef',
        message: 'A cash refund needs the custody evidence reference for the payout.',
      });
    }
  } else {
    const reference = input.destinationRef?.trim() ?? '';
    if (reference.length === 0 || reference.length > REFERENCE_MAX) {
      issues.push({ field: 'destinationRef', message: 'A bank refund needs the destination reference.' });
    }
  }
  if (input.operationId.trim().length === 0) {
    issues.push({ field: 'operationId', message: 'A refund request needs a stable operation id.' });
  }
  return issues;
}

/**
 * The body LegacyRefundRequestDto accepts. The legacy rail names the ledger's
 * closed destination: cash stays cash, bank is the bank_transfer rail. Only
 * the reference the chosen destination requires is sent.
 */
export function ledgerRefundRequestBody(
  input: LedgerRefundRequestInput,
  amount?: string,
): Record<string, string> {
  const body: Record<string, string> = {
    payment_id: input.paymentId.trim(),
    reason: input.reason.trim(),
    refund_method: input.destinationKind === 'bank' ? 'bank_transfer' : 'cash',
  };
  if (amount !== undefined) body.amount = amount;
  if (input.destinationKind === 'bank') {
    body.destination_ref = (input.destinationRef ?? '').trim();
  } else {
    body.custody_evidence_ref = (input.custodyEvidenceRef ?? '').trim();
  }
  return body;
}

/** One stable key per logical request: refund:<payment UUID>:<operation id>. */
export function ledgerRefundOperationKey(paymentId: string, operationId: string): string {
  return `refund:${paymentId.trim()}:${operationId.trim()}`;
}

/** A fresh operation id for one request intent; retries reuse it. */
export function newLedgerRefundOperationId(): string {
  return globalThis.crypto.randomUUID();
}
