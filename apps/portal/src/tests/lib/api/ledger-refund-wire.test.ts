/**
 * FR-029 / BP-PAYMENT-REFUND-001 wire contract tests.
 *
 * The ledger refund response is parsed field by field: an amount stays the
 * exact decimal string the backend sent (never a JavaScript number), and any
 * shape that is not FinanceLedgerRefundResponseDto is refused instead of being
 * mapped onto a status the ledger cannot hold.
 */
import { describe, expect, it } from 'vitest';
import {
  ledgerRefundOperationKey,
  ledgerRefundRequestBody,
  LedgerRefundWireError,
  parseLedgerRefund,
  validateLedgerRefundRequest,
  type LedgerRefundRequestInput,
} from '@/lib/api/financial/ledger-refund-wire';

const REFUND_ID = '11111111-1111-4111-8111-111111111111';
const SETTLEMENT_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const PAYMENT_ID = '44444444-4444-4444-8444-444444444444';
const ACTOR_ID = '55555555-5555-4555-8555-555555555555';

function response(overrides: Record<string, unknown> = {}) {
  return {
    id: REFUND_ID,
    kind: 'refund',
    origin: 'manual',
    settlement_id: SETTLEMENT_ID,
    student_id: STUDENT_ID,
    amount: '100.05',
    currency: 'KES',
    status: 'requested',
    destination_kind: 'cash',
    destination_ref: null,
    custody_evidence_ref: 'CUSTODY-1',
    requested_by: ACTOR_ID,
    approved_by: null,
    version: 1,
    is_payment: false,
    ...overrides,
  };
}

const request: LedgerRefundRequestInput = {
  paymentId: PAYMENT_ID,
  reason: 'Cancelled enrolment',
  destinationKind: 'cash',
  custodyEvidenceRef: 'CUSTODY-1',
  operationId: 'op-9',
};

describe('parseLedgerRefund (FR-029)', () => {
  it('keeps the amount as the exact wire string, never a number', () => {
    const parsed = parseLedgerRefund(response());
    expect(parsed.amount).toBe('100.05');
    expect(typeof parsed.amount).toBe('string');
    expect(parsed).toMatchObject({
      kind: 'refund',
      origin: 'manual',
      status: 'requested',
      destination_kind: 'cash',
      is_payment: false,
      version: 1,
    });
  });

  it('preserves null optional references and the approving actor', () => {
    const parsed = parseLedgerRefund(
      response({
        status: 'applied',
        destination_kind: 'bank',
        destination_ref: 'BANK-77',
        custody_evidence_ref: null,
        approved_by: ACTOR_ID,
        version: 2,
      }),
    );
    expect(parsed.destination_kind).toBe('bank');
    expect(parsed.destination_ref).toBe('BANK-77');
    expect(parsed.custody_evidence_ref).toBeNull();
    expect(parsed.approved_by).toBe(ACTOR_ID);
    expect(parsed.status).toBe('applied');
  });

  it.each([
    ['a numeric amount', { amount: 100.05 }],
    ['a one-decimal amount', { amount: '100.5' }],
    ['a three-decimal amount', { amount: '100.005' }],
    ['a zero amount', { amount: '0.00' }],
    ['a negative amount', { amount: '-100.00' }],
    ['an exponent amount', { amount: '1e2' }],
    ['a legacy processed status', { status: 'processed' }],
    ['a pending status', { status: 'pending' }],
    ['a provider destination', { destination_kind: 'provider_account' }],
    ['a credit-note destination', { destination_kind: 'credit_note' }],
    ['a payment masquerading as a refund', { is_payment: true }],
    ['a correction kind', { kind: 'correction' }],
    ['a non-manual origin', { origin: 'provider' }],
    ['an unknown currency', { currency: 'ZZZ' }],
    ['a fractional version', { version: 1.5 }],
    ['a missing settlement', { settlement_id: undefined }],
    ['an empty destination reference', { destination_ref: '' }],
  ])('refuses %s', (_label, override) => {
    expect(() => parseLedgerRefund(response(override))).toThrow(LedgerRefundWireError);
  });

  it('refuses a response that is not an object', () => {
    expect(() => parseLedgerRefund(null)).toThrow(LedgerRefundWireError);
  });
});

describe('ledger refund request (FR-029)', () => {
  it('maps cash to the legacy cash rail and carries its custody evidence', () => {
    expect(ledgerRefundRequestBody(request)).toEqual({
      payment_id: PAYMENT_ID,
      reason: 'Cancelled enrolment',
      refund_method: 'cash',
      custody_evidence_ref: 'CUSTODY-1',
    });
  });

  it('maps bank to the legacy bank_transfer rail and carries its reference', () => {
    expect(
      ledgerRefundRequestBody({
        ...request,
        destinationKind: 'bank',
        destinationRef: 'BANK-77',
        custodyEvidenceRef: undefined,
      }, '25.00'),
    ).toEqual({
      payment_id: PAYMENT_ID,
      reason: 'Cancelled enrolment',
      refund_method: 'bank_transfer',
      destination_ref: 'BANK-77',
      amount: '25.00',
    });
  });

  it('builds the stable Idempotency-Key the backend expects', () => {
    expect(ledgerRefundOperationKey(PAYMENT_ID, 'op-9')).toBe(
      `refund:${PAYMENT_ID}:op-9`,
    );
  });

  it('accepts a complete cash or bank request', () => {
    expect(validateLedgerRefundRequest(request, { amount: '10.00' })).toEqual([]);
    expect(
      validateLedgerRefundRequest(
        { ...request, destinationKind: 'bank', destinationRef: 'BANK-77' },
        { amount: '10.00' },
      ),
    ).toEqual([]);
  });

  it('requires cash custody evidence and a bank destination reference', () => {
    const cash = validateLedgerRefundRequest({ ...request, custodyEvidenceRef: '' });
    expect(cash.map((issue) => issue.field)).toContain('custodyEvidenceRef');
    expect(cash[0].message).toBe(
      'A cash refund needs the custody evidence reference for the payout.',
    );
    const bank = validateLedgerRefundRequest({
      ...request,
      destinationKind: 'bank',
      custodyEvidenceRef: undefined,
      destinationRef: '   ',
    });
    expect(bank.map((issue) => issue.field)).toContain('destinationRef');
    expect(bank[0].message).toBe('A bank refund needs the destination reference.');
  });

  it('never accepts float-shaped or zero amounts, or a short reason', () => {
    const issues = validateLedgerRefundRequest(
      { ...request, paymentId: 'pay1', reason: 'no' },
      { amount: 12.5 as unknown as string },
    );
    expect(issues.map((issue) => issue.field)).toEqual([
      'paymentId',
      'amount',
      'reason',
    ]);
    expect(
      validateLedgerRefundRequest(request, { amount: '0.00' }).map((issue) => issue.field),
    ).toContain('amount');
  });
});
