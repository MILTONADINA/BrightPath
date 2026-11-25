/**
 * Tests for lib/api/financial/refunds.ts
 *
 * Mocks backendApi and asserts the row mapping + the IDOR-safe approve/reject
 * calls (no client-supplied actor id is ever sent — the backend derives it
 * from the JWT).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchRefunds,
  refundPayment,
  requestMeasuredRefund,
  approveRefund,
  rejectRefund,
  confirmAppliedRefund,
  fetchOverduePayments,
  getPaymentStats,
  fetchTenantPayments,
  fetchPaymentHistory,
} from '@/lib/api/financial/refunds';

const REFUND_ID = '11111111-1111-1111-1111-111111111111';
const TENANT_ID = '22222222-2222-2222-2222-222222222222';
const PAYMENT_ID = '33333333-3333-3333-3333-333333333333';
const STUDENT_ID = '44444444-4444-4444-4444-444444444444';
const ACTOR_ID = '55555555-5555-5555-5555-555555555555';
const SETTLEMENT_ID = '77777777-7777-4777-8777-777777777777';

function ledgerRefund(overrides: Record<string, unknown> = {}) {
  return {
    id: REFUND_ID,
    kind: 'refund',
    origin: 'manual',
    settlement_id: SETTLEMENT_ID,
    student_id: STUDENT_ID,
    amount: '150.50',
    currency: 'KES',
    status: 'requested',
    destination_kind: 'cash',
    destination_ref: null,
    custody_evidence_ref: 'CUSTODY-2026-001',
    requested_by: ACTOR_ID,
    approved_by: null,
    version: 1,
    is_payment: false,
    ...overrides,
  };
}

const refundRequest = {
  paymentId: PAYMENT_ID,
  reason: 'Cancelled enrolment',
  destinationKind: 'cash' as const,
  custodyEvidenceRef: 'CUSTODY-2026-001',
  operationId: 'op-1',
};

function refundRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REFUND_ID,
    tenant_id: TENANT_ID,
    payment_id: PAYMENT_ID,
    student_id: STUDENT_ID,
    amount: '150.50',
    currency: 'KES',
    reason: 'Overpaid',
    refund_method: null,
    status: 'pending',
    requested_by: ACTOR_ID,
    approved_by: null,
    processed_date: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
    payments: {
      id: PAYMENT_ID,
      receipt_number: 'RCPT-001',
      amount: '150.50',
      payment_method: 'mpesa',
      payment_date: '2026-01-01T00:00:00.000Z',
      status: 'completed',
    },
    students: {
      id: STUDENT_ID,
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'S-1',
    },
    ...overrides,
  };
}

function paymentRow(
  id = '66666666-6666-4666-8666-666666666666',
  overrides: Record<string, unknown> = {},
) {
  return {
    id,
    tenant_id: TENANT_ID,
    receipt_number: `RCPT-${id.slice(-6)}`,
    student_id: STUDENT_ID,
    invoice_id: null,
    guardian_id: null,
    amount: '100.00',
    currency: 'KES',
    payment_method: 'mpesa',
    payment_reference: null,
    phone_number: null,
    payment_date: '2026-02-02T00:00:00.000Z',
    processed_by: null,
    status: 'completed',
    notes: null,
    metadata: null,
    created_at: '2026-02-02T00:00:00.000Z',
    updated_at: '2026-02-02T00:00:00.000Z',
    organization_id: null,
    deleted_at: null,
    students: {
      id: STUDENT_ID,
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'S-1',
    },
    invoices: null,
    ...overrides,
  };
}

function paymentId(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

describe('api/financial/refunds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, limit: 25, hasMore: false, nextCursor: null, generation: '00000000000000000000000000000000' } },
    });
    mockPost.mockResolvedValue({ data: ledgerRefund() });
  });

  it('fetchRefunds maps the joined backend row into the UI shape', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{
          ...refundRow(),
        }],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: '11111111111111111111111111111111' },
      },
    });
    const result = await fetchRefunds();
    expect(mockGet).toHaveBeenCalledWith('/finance/refunds');
    expect(result.data[0]).toEqual({
      id: REFUND_ID,
      amount: '150.50',
      currency: 'KES',
      reason: 'Overpaid',
      status: 'pending',
      created_at: '2026-01-01T00:00:00.000Z',
      student: { full_name: 'Ada Lovelace' },
      payment: { reference: 'RCPT-001' },
    });
  });

  it('preserves an authoritative empty terminal refund page', async () => {
    const result = await fetchRefunds();

    expect(result).toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 25,
        hasMore: false,
        nextCursor: null,
        generation: '00000000000000000000000000000000',
      },
    });
  });

  it('preserves contract-authorized null reason without inventing a fallback', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [refundRow({ reason: null })],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: '22222222222222222222222222222222' },
      },
    });
    const { data: [row] } = await fetchRefunds();
    expect(row.reason).toBeNull();
    expect(row.student.full_name).toBe('Ada Lovelace');
  });

  it('fetchRefunds forwards the opaque continuation and limit contract', async () => {
    await fetchRefunds({ after: 'opaque-next', limit: 25 });
    expect(mockGet).toHaveBeenCalledWith('/finance/refunds', {
      params: { after: 'opaque-next', limit: 25 },
    });
  });

  it('rejects an empty continuation that claims another refund page', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: {
          total: 2,
          limit: 25,
          hasMore: true,
          nextCursor: 'another-refund-page',
          generation: 'f'.repeat(32),
        },
      },
    });

    await expect(fetchRefunds({ after: 'current-refund-page', limit: 25 })).rejects.toThrow(
      'Invalid refund page response',
    );
  });

  it.each([
    [
      'a missing continuation cursor',
      { total: 2, limit: 1, hasMore: true, nextCursor: null, generation: 'a'.repeat(32) },
    ],
    [
      'a malformed generation token',
      { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: 'g1' },
    ],
  ])('rejects %s instead of silently truncating refunds', async (_caseName, meta) => {
    mockGet.mockResolvedValue({ data: { data: [refundRow()], meta } });

    await expect(fetchRefunds()).rejects.toThrow(
      'Invalid refund page response',
    );
  });

  it.each([undefined, null, 'US', 'usd', 'US1', 'ZZZ'])(
    'rejects a missing or invalid refund currency (%s)',
    async (currency) => {
      mockGet.mockResolvedValue({
        data: {
          data: [refundRow({ currency })],
          meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: '3'.repeat(32) },
        },
      });

      await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
    },
  );

  it('rejects a refund page without its required row array', async () => {
    mockGet.mockResolvedValue({
      data: {
        meta: { total: 0, limit: 25, hasMore: false, nextCursor: null, generation: '4'.repeat(32) },
      },
    });

    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
  });

  it('rejects malformed full refund identity/status/date/money fields', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [refundRow({ status: '', updated_at: 'not-a-date' })],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: '5'.repeat(32) },
      },
    });

    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
  });

  it('rejects a refund page longer than its declared limit or total', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [refundRow(), refundRow({ id: '66666666-6666-6666-6666-666666666666' })],
        meta: { total: 1, limit: 1, hasMore: false, nextCursor: null, generation: '6'.repeat(32) },
      },
    });

    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
  });

  it('rejects duplicate identities within a terminal first refund page', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [refundRow(), refundRow()],
        meta: { total: 2, limit: 25, hasMore: false, nextCursor: null, generation: 'd'.repeat(32) },
      },
    });

    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
  });

  it('rejects false EOF and a continuation cursor attached to EOF', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [refundRow()],
        meta: { total: 2, limit: 25, hasMore: false, nextCursor: null, generation: '7'.repeat(32) },
      },
    });
    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');

    mockGet.mockResolvedValueOnce({
      data: {
        data: [refundRow()],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: 'forged', generation: '8'.repeat(32) },
      },
    });
    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
  });

  it.each([
    ['payment relation', { payment_id: '77777777-7777-7777-7777-777777777777' }],
    ['student relation', { student_id: '88888888-8888-8888-8888-888888888888' }],
    ['refund exceeds payment', { amount: '151.00' }],
    ['refund status vocabulary', { status: 'cancelled' }],
    ['joined payment method vocabulary', {
      payments: { ...refundRow().payments, payment_method: 'barter' },
    }],
    ['joined payment status vocabulary', {
      payments: { ...refundRow().payments, status: 'settled' },
    }],
  ])('rejects a mismatched refund %s', async (_label, override) => {
    mockGet.mockResolvedValue({
      data: {
        data: [refundRow(override)],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: '9'.repeat(32) },
      },
    });

    await expect(fetchRefunds()).rejects.toThrow('Invalid refund page response');
  });

  it('refundPayment delegates full-headroom derivation to the backend', async () => {
    await refundPayment(refundRequest);
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).toHaveBeenCalledWith('/finance/refunds/full', {
      payment_id: PAYMENT_ID,
      reason: 'Cancelled enrolment',
      refund_method: 'cash',
      custody_evidence_ref: 'CUSTODY-2026-001',
    }, { headers: { 'idempotency-key': `refund:${PAYMENT_ID}:op-1` } });
  });

  it('does not send a client-derived gross amount for a full refund', async () => {
    await refundPayment({ ...refundRequest, reason: 'Duplicate charge' });
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('amount');
  });

  it('requestMeasuredRefund sends the exact amount and the bank destination', async () => {
    mockPost.mockResolvedValue({
      data: ledgerRefund({
        status: 'applied',
        destination_kind: 'bank',
        custody_evidence_ref: null,
        destination_ref: 'BANK-REF-77',
        approved_by: ACTOR_ID,
        version: 2,
      }),
    });
    const result = await requestMeasuredRefund(
      {
        ...refundRequest,
        destinationKind: 'bank',
        destinationRef: 'BANK-REF-77',
        custodyEvidenceRef: undefined,
      },
      '150.50',
    );
    expect(mockPost).toHaveBeenCalledWith('/finance/refunds', {
      payment_id: PAYMENT_ID,
      reason: 'Cancelled enrolment',
      refund_method: 'bank_transfer',
      destination_ref: 'BANK-REF-77',
      amount: '150.50',
    }, { headers: { 'idempotency-key': `refund:${PAYMENT_ID}:op-1` } });
    expect(result.amount).toBe('150.50');
    expect(result.status).toBe('applied');
    expect(result.destination_kind).toBe('bank');
  });

  it('refuses a cash refund with no custody evidence before sending anything', async () => {
    await expect(
      refundPayment({ ...refundRequest, custodyEvidenceRef: '   ' }),
    ).rejects.toThrow('A cash refund needs the custody evidence reference for the payout.');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('approveRefund posts to the approve route WITHOUT any client actor id', async () => {
    mockPost.mockResolvedValue({
      data: ledgerRefund({ status: 'applied', approved_by: ACTOR_ID, version: 2 }),
    });
    const result = await approveRefund(REFUND_ID);
    expect(mockPost).toHaveBeenCalledWith(`/finance/refunds/${REFUND_ID}/approve`, {});
    // Guard: the body must not smuggle an approved_by / actor id.
    const body = mockPost.mock.calls[0][1];
    expect(body).toEqual({});
    expect(result.status).toBe('applied');
    expect(result.approved_by).toBe(ACTOR_ID);
  });

  it('rejectRefund posts to the reject route and reads the rejected status', async () => {
    mockPost.mockResolvedValue({ data: ledgerRefund({ status: 'rejected', version: 2 }) });
    const result = await rejectRefund(REFUND_ID);
    expect(mockPost).toHaveBeenCalledWith(`/finance/refunds/${REFUND_ID}/reject`, {});
    expect(result.status).toBe('rejected');
  });

  it('confirmAppliedRefund only confirms the applied ledger fact', async () => {
    mockPost.mockResolvedValue({
      data: ledgerRefund({ status: 'applied', approved_by: ACTOR_ID, version: 2 }),
    });
    const result = await confirmAppliedRefund(REFUND_ID);
    expect(mockPost).toHaveBeenCalledWith(`/finance/refunds/${REFUND_ID}/process`, {});
    expect(result.status).toBe('applied');
  });

  it('refuses a legacy "processed" status instead of renaming it', async () => {
    mockPost.mockResolvedValue({ data: ledgerRefund({ status: 'processed' }) });
    await expect(confirmAppliedRefund(REFUND_ID)).rejects.toThrow(
      'Ledger refund response field "status" does not match the FR-029 contract',
    );
  });

  it('fetchOverduePayments hits the overdue-fees endpoint', async () => {
    mockGet.mockResolvedValue({ data: { count: 3 } });
    const data = await fetchOverduePayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/overdue-fees');
    expect(data).toEqual({ count: 3 });
  });

  it('getPaymentStats hits the analytics endpoint', async () => {
    mockGet.mockResolvedValue({
      data: {
        currency: 'KES',
        total_collected: '1000.00',
        total_pending: '0.00',
        total_overdue: '0.00',
        collection_rate: 100,
        avg_payment_time_days: 0,
        payment_method_breakdown: [{ method: 'cash', amount: '1000.00', count: 1 }],
      },
    });
    const stats = await getPaymentStats();
    expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments', { params: {} });
    expect(stats.total_collected).toBe('1000.00');
  });

  it('getPaymentStats forwards a tenant-calendar reporting window', async () => {
    mockGet.mockResolvedValue({
      data: {
        currency: 'KES',
        total_collected: '0.00',
        total_pending: '0.00',
        total_overdue: '0.00',
        collection_rate: 0,
        avg_payment_time_days: 0,
        payment_method_breakdown: [],
      },
    });
    await getPaymentStats(
      new Date('2026-03-01T00:30:00Z'),
      new Date('2026-03-31T18:00:00Z'),
      'Africa/Nairobi',
    );
    expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments', {
      params: { from: '2026-03-01', to: '2026-03-31' },
    });
  });

  it('fetchTenantPayments returns the payments list', async () => {
    const row = paymentRow();
    mockGet.mockResolvedValue({
      data: {
        data: [row],
        meta: {
          total: 1,
          limit: 100,
          hasMore: false,
          nextCursor: null,
          generation: '0123456789abcdef0123456789abcdef',
        },
      },
    });
    const rows = await fetchTenantPayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', {
      params: { limit: 100 },
    });
    expect(rows).toEqual([row]);
  });

  it('fetchPaymentHistory includes tagged payment 101 from the second authoritative page', async () => {
    const generation = 'a'.repeat(32);
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      paymentRow(paymentId(index + 1), { amount: `${index + 1}.00` }),
    );
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: firstPage,
          meta: {
            total: 101,
            limit: 100,
            hasMore: true,
            nextCursor: 'after-payment-100',
            generation,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow(paymentId(101), {
            amount: '101.00',
            notes: 'PAGE TWO PAYMENT',
            created_at: '2025-01-01T00:00:00.000Z',
          })],
          meta: {
            total: 101,
            limit: 100,
            hasMore: false,
            nextCursor: null,
            generation,
          },
        },
      });

    const rows = await fetchPaymentHistory({ method: 'mpesa', status: 'all' });

    expect(rows).toHaveLength(101);
    expect(rows.slice(-1)[0]).toMatchObject({
      id: paymentId(101),
      amount: '101.00',
      description: 'PAGE TWO PAYMENT',
    });
    expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/payments/export-page', {
      params: { limit: 100, method: 'mpesa' },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/payments/export-page', {
      params: { limit: 100, method: 'mpesa', after: 'after-payment-100' },
    });
  });

  it('fetchPaymentHistory preserves and maps a complete single page', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [paymentRow(undefined, {
          amount: '75.00',
          receipt_number: 'RC-9',
          payment_reference: 'TX-9',
          notes: 'note',
        })],
        meta: {
          total: 1,
          limit: 100,
          hasMore: false,
          nextCursor: null,
          generation: 'b'.repeat(32),
        },
      },
    });
    const rows = await fetchPaymentHistory({ method: 'mpesa', status: 'all' });
    expect(mockGet).toHaveBeenCalledWith('/finance/payments/export-page', {
      params: { limit: 100, method: 'mpesa' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: '66666666-6666-4666-8666-666666666666',
      amount: '75.00',
      payment_type: 'payment',
      transaction_id: 'RC-9',
      transaction_ref: 'TX-9',
      description: 'note',
    });
  });

  it('fetchPaymentHistory preserves a verified empty payment ledger', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: {
          total: 0,
          limit: 100,
          hasMore: false,
          nextCursor: null,
          generation: '0'.repeat(32),
        },
      },
    });

    await expect(fetchPaymentHistory()).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['currency', { currency: undefined }],
    ['method', { payment_method: 'barter' }],
    ['status', { status: 'settled' }],
    ['timestamp', { created_at: undefined }],
  ])('rejects malformed payment-history %s instead of fabricating it', async (_label, override) => {
    mockGet.mockResolvedValue({
      data: {
        data: [paymentRow(undefined, override)],
        meta: {
          total: 1,
          limit: 100,
          hasMore: false,
          nextCursor: null,
          generation: 'c'.repeat(32),
        },
      },
    });

    await expect(fetchPaymentHistory()).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );
  });
});
