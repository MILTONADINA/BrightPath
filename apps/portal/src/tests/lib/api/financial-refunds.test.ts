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
  approveRefund,
  rejectRefund,
  processApprovedRefund,
  fetchOverduePayments,
  getPaymentStats,
  fetchTenantPayments,
  fetchPaymentHistory,
} from '@/lib/api/financial/refunds';

describe('api/financial/refunds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  it('fetchRefunds maps the joined backend row into the UI shape', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'ref1',
          amount: '150.50',
          currency: 'KES',
          reason: 'Overpaid',
          status: 'pending',
          created_at: '2026-01-01',
          payments: { receipt_number: 'RCPT-001' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
      ],
    });
    const result = await fetchRefunds();
    expect(mockGet).toHaveBeenCalledWith('/finance/refunds');
    expect(result[0]).toEqual({
      id: 'ref1',
      amount: '150.50',
      currency: 'KES',
      reason: 'Overpaid',
      status: 'pending',
      created_at: '2026-01-01',
      student: { full_name: 'Ada Lovelace' },
      payment: { reference: 'RCPT-001' },
    });
  });

  it('fetchRefunds unwraps a paginated { data } envelope and falls back for missing joins', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 'r2', amount: 0, status: 'approved', created_at: 'x' }] },
    });
    const [row] = await fetchRefunds();
    expect(row.student.full_name).toBe('Unknown');
    expect(row.payment.reference).toBe('-');
    expect(row.currency).toBe('KES');
  });

  it('fetchRefunds forwards the backend page and limit contract', async () => {
    await fetchRefunds({ page: 2, limit: 25 });
    expect(mockGet).toHaveBeenCalledWith('/finance/refunds', {
      params: { page: 2, limit: 25 },
    });
  });

  it('refundPayment resolves the payment amount then posts a full refund', async () => {
    // payments.amount is @db.Decimal: Prisma serialises it out as a string.
    mockGet.mockResolvedValue({ data: { id: 'pay1', amount: '200.00' } });
    await refundPayment('pay1', 'Cancelled enrolment');
    expect(mockGet).toHaveBeenCalledWith('/finance/payments/pay1');
    expect(mockPost).toHaveBeenCalledWith('/finance/refunds', {
      payment_id: 'pay1',
      amount: '200.00',
      reason: 'Cancelled enrolment',
    });
  });

  it('refundPayment sends amount as an exact decimal STRING, never a number', async () => {
    // CreateRefundDto.amount is @IsExactMoney — a JSON number is a 400.
    mockGet.mockResolvedValue({ data: { id: 'pay1', amount: '1250.75' } });
    await refundPayment('pay1', 'Duplicate charge');
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('1250.75');
  });

  it('refundPayment refuses a payment amount it cannot send exactly', async () => {
    mockGet.mockResolvedValue({ data: { id: 'pay1', amount: '12.3456' } });
    await expect(refundPayment('pay1', 'Duplicate charge')).rejects.toThrow();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('approveRefund posts to the approve route WITHOUT any client actor id', async () => {
    await approveRefund('ref1');
    expect(mockPost).toHaveBeenCalledWith('/finance/refunds/ref1/approve', {});
    // Guard: the body must not smuggle an approved_by / actor id.
    const body = mockPost.mock.calls[0][1];
    expect(body).toEqual({});
  });

  it('rejectRefund posts to the reject route', async () => {
    await rejectRefund('ref1');
    expect(mockPost).toHaveBeenCalledWith('/finance/refunds/ref1/reject', {});
  });

  it('processApprovedRefund posts to the accounting transition route', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ref-approved', status: 'processed', amount: '731.25' } });
    const result = await processApprovedRefund('ref-approved');
    expect(mockPost).toHaveBeenCalledWith('/finance/refunds/ref-approved/process', {});
    expect(result).toEqual({ id: 'ref-approved', status: 'processed', amount: '731.25' });
  });

  it('fetchOverduePayments hits the overdue-fees endpoint', async () => {
    mockGet.mockResolvedValue({ data: { count: 3 } });
    const data = await fetchOverduePayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/overdue-fees');
    expect(data).toEqual({ count: 3 });
  });

  it('getPaymentStats hits the analytics endpoint', async () => {
    mockGet.mockResolvedValue({ data: { total_collected: 1000 } });
    const stats = await getPaymentStats();
    expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments');
    expect(stats.total_collected).toBe(1000);
  });

  it('fetchTenantPayments returns the payments list', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
    const rows = await fetchTenantPayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/payments');
    expect(rows).toEqual([{ id: 'p1' }]);
  });

  it('fetchPaymentHistory includes tagged payment 101 from the second authoritative page', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `payment-${index + 1}`,
      amount: String(index + 1),
      payment_method: 'mpesa',
      status: 'completed',
      created_at: '2026-02-02',
    }));
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: firstPage,
          meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'after-payment-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{
            id: 'payment-tagged-101',
            amount: '101',
            payment_method: 'mpesa',
            status: 'completed',
            notes: 'PAGE TWO PAYMENT',
            created_at: '2025-01-01',
          }],
          meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const rows = await fetchPaymentHistory({ method: 'mpesa', status: 'all' });

    expect(rows).toHaveLength(101);
    expect(rows.at(-1)).toMatchObject({
      id: 'payment-tagged-101',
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
        data: [{
          id: 'p1',
          amount: '75',
          currency: 'KES',
          payment_method: 'mpesa',
          status: 'completed',
          receipt_number: 'RC-9',
          payment_reference: 'TX-9',
          notes: 'note',
          created_at: '2026-02-02',
        }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const rows = await fetchPaymentHistory({ method: 'mpesa', status: 'all' });
    expect(mockGet).toHaveBeenCalledWith('/finance/payments/export-page', {
      params: { limit: 100, method: 'mpesa' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 'p1',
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
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchPaymentHistory()).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
});
