/**
 * Tests for finance.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchRecentInvoices,
  fetchRecentPayments,
  fetchUnreconciledPayments,
  fetchUnreconciledInvoices,
  fetchReconciliationHistory,
  reconcilePayment,
  fetchFinanceSummary,
  fetchPaymentsByMethod,
  fetchFeeCollectionByGrade,
  fetchUnmatchedPayments,
  fetchUnpaidInvoices,
  fetchStudentInvoicesForMatch,
  matchPaymentToInvoice,
  createInvoice,
  fetchInvoices,
  fetchInvoiceById,
  updateInvoice,
  recordPayment,
  fetchPayments,
  fetchPaymentById,
  processRefund,
  fetchRefunds,
  fetchUnpaidInvoicesForReconciliation,
  autoMatchPayments,
} from '@/lib/api/finance';

describe('Finance API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============ Recent Invoices & Payments ============

  describe('fetchRecentInvoices', () => {
    it('calls GET /finance/invoices/recent with default limit', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'i1' }] });
      const result = await fetchRecentInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/recent', { params: { limit: 10 } });
      expect(result).toEqual([{ id: 'i1' }]);
    });

    it('passes custom limit', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchRecentInvoices('t1', 5);
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/recent', { params: { limit: 5 } });
    });
  });

  describe('fetchRecentPayments', () => {
    it('calls GET /finance/payments/recent with default limit', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'p1' }] });
      const result = await fetchRecentPayments();
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/recent', { params: { limit: 10 } });
      expect(result).toEqual([{ id: 'p1' }]);
    });

    it('passes custom limit', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchRecentPayments('t1', 20);
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/recent', { params: { limit: 20 } });
    });
  });

  // ============ Reconciliation ============

  describe('fetchUnreconciledPayments', () => {
    it('calls GET /finance/payments/unreconciled', async () => {
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{ id: 'p1', status: 'pending' }],
          meta: { hasMore: false, nextCursor: null, total: 1, limit: 100 },
        },
      });
      const result = await fetchUnreconciledPayments();
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/unreconciled', {
        params: { limit: 100 },
      });
      expect(result).toEqual([{ id: 'p1', status: 'pending' }]);
    });
  });

  describe('fetchUnreconciledInvoices', () => {
    it('calls GET /finance/invoices/unreconciled', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'i1' }] });
      const result = await fetchUnreconciledInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/unreconciled');
      expect(result).toEqual([{ id: 'i1' }]);
    });
  });

  describe('fetchReconciliationHistory', () => {
    it('calls GET /finance/reconciliation/history with default limit', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'r1' }] });
      const result = await fetchReconciliationHistory();
      expect(mockGet).toHaveBeenCalledWith('/finance/reconciliation/history', { params: { limit: 50 } });
      expect(result).toEqual([{ id: 'r1' }]);
    });

    it('accepts custom limit', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchReconciliationHistory('t1', 100);
      expect(mockGet).toHaveBeenCalledWith('/finance/reconciliation/history', { params: { limit: 100 } });
    });
  });

  describe('reconcilePayment', () => {
    it('calls POST /finance/reconciliation with an exact decimal STRING amount', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'r1', amount: 1000 } });
      const result = await reconcilePayment('p1', 'i1', '1000.00');
      expect(mockPost).toHaveBeenCalledWith('/finance/reconciliation', {
        paymentId: 'p1', invoiceId: 'i1', amount: '1000.00',
      });
      // ReconcilePaymentDto.amount is @IsExactMoney: a JSON number is a 400.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(typeof body.amount).toBe('string');
      expect(result.amount).toBe(1000);
    });

    it('canonicalises a typed amount and refuses one it cannot send exactly', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'r1' } });
      await reconcilePayment('p1', 'i1', '1000.5');
      expect(mockPost).toHaveBeenCalledWith('/finance/reconciliation', {
        paymentId: 'p1', invoiceId: 'i1', amount: '1000.50',
      });
      await expect(reconcilePayment('p1', 'i1', '10.005')).rejects.toThrow();
    });
  });

  // ============ Finance Reports ============

  describe('fetchFinanceSummary', () => {
    it('calls GET /finance/summary with date range', async () => {
      const summary = { totalRevenue: 100000, totalExpenses: 50000, outstandingFees: 20000, collectionRate: 80 };
      mockGet.mockResolvedValueOnce({ data: summary });
      const result = await fetchFinanceSummary('t1', '2025-01-01', '2025-12-31');
      expect(mockGet).toHaveBeenCalledWith('/finance/summary', {
        params: { startDate: '2025-01-01', endDate: '2025-12-31' },
      });
      expect(result).toEqual(summary);
    });
  });

  describe('fetchPaymentsByMethod', () => {
    it('uses the routed payment analytics breakdown contract', async () => {
      const breakdown = [
        { payment_method: 'mpesa', amount: 50000 },
        { payment_method: 'cash', amount: 30000 },
      ];
      mockGet.mockResolvedValueOnce({ data: { payment_method_breakdown: breakdown } });
      const result = await fetchPaymentsByMethod('t1', '2025-01-01', '2025-06-30');
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments', {
        params: { from: '2025-01-01', to: '2025-06-30' },
      });
      expect(result).toEqual(breakdown);
    });
  });

  describe('fetchFeeCollectionByGrade', () => {
    it('calls GET /finance/collection/by-grade', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ grade: 'Grade 1', collected: 90000 }] });
      const result = await fetchFeeCollectionByGrade();
      expect(mockGet).toHaveBeenCalledWith('/finance/collection/by-grade');
      expect(result).toEqual([{ grade: 'Grade 1', collected: 90000 }]);
    });
  });

  // ============ Reconciliation Page ============

  describe('fetchUnmatchedPayments', () => {
    it('walks every authoritative unmatched-payment page', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'p1', amount: 5000 }],
            meta: { hasMore: true, nextCursor: 'p2', total: 2, limit: 100 },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'p2', amount: 2500 }],
            meta: { hasMore: false, nextCursor: null, total: 2, limit: 100 },
          },
        });
      const result = await fetchUnmatchedPayments();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/payments/unmatched', {
        params: { limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/payments/unmatched', {
        params: { limit: 100, after: 'p2' },
      });
      expect(result).toEqual([
        { id: 'p1', amount: 5000 },
        { id: 'p2', amount: 2500 },
      ]);
    });
  });

  describe('fetchUnpaidInvoices', () => {
    it('calls GET /finance/invoices/unpaid', async () => {
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{ id: 'i1' }],
          meta: { hasMore: false, nextCursor: null, total: 1, limit: 100 },
        },
      });
      const result = await fetchUnpaidInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/unpaid', {
        params: { limit: 100 },
      });
      expect(result).toEqual([{ id: 'i1' }]);
    });
  });

  describe('fetchStudentInvoicesForMatch', () => {
    it('calls GET /finance/students/:studentId/invoices/unpaid', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'i1', invoice_number: 'INV-001' }] });
      const result = await fetchStudentInvoicesForMatch('st1');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/st1/invoices/unpaid');
      expect(result).toEqual([{ id: 'i1', invoice_number: 'INV-001' }]);
    });
  });

  describe('matchPaymentToInvoice', () => {
    it('calls POST /finance/reconciliation/match', async () => {
      mockPost.mockResolvedValueOnce({});
      await matchPaymentToInvoice('p1', 'i1');
      expect(mockPost).toHaveBeenCalledWith('/finance/reconciliation/match', {
        paymentId: 'p1', invoiceId: 'i1',
      });
    });
  });

  // ============ Invoices CRUD ============

  describe('createInvoice', () => {
    it('calls POST /finance/invoices', async () => {
      const input = { student_id: 'st1', total_amount: '5000.00', due_date: '2025-06-01' };
      mockPost.mockResolvedValueOnce({ data: { id: 'i1', ...input } });
      const result = await createInvoice(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices', input);
      expect(result.id).toBe('i1');
    });
  });

  describe('fetchInvoices', () => {
    it('calls GET /finance/invoices with params', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'i1' }] });
      const result = await fetchInvoices({ status: 'pending', limit: 20 });
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
        params: { status: 'pending', limit: 20 },
      });
      expect(result).toEqual([{ id: 'i1' }]);
    });

    it('works without params', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices', { params: undefined });
    });

    it('unwraps the cursor page and forwards only canonical invoice filter names', async () => {
      mockGet.mockResolvedValueOnce({
        data: { data: [{ id: 'i-page' }], meta: { hasMore: false } },
      });
      const filters = {
        student_id: 'student-1',
        start_date: '2026-01-01',
        end_date: '2026-01-31',
        limit: 100,
      };
      await expect(fetchInvoices(filters)).resolves.toEqual([{ id: 'i-page' }]);
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices', { params: filters });
    });
  });

  describe('fetchInvoiceById', () => {
    it('calls GET /finance/invoices/:id', async () => {
      mockGet.mockResolvedValueOnce({ data: { id: 'i1', total_amount: 5000 } });
      const result = await fetchInvoiceById('i1');
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/i1');
      expect(result.total_amount).toBe(5000);
    });
  });

  describe('updateInvoice', () => {
    it('calls PATCH /finance/invoices/:id', async () => {
      mockPatch.mockResolvedValueOnce({ data: { id: 'i1', total_amount: '6000.00' } });
      const result = await updateInvoice('i1', { total_amount: '6000.00' });
      expect(mockPatch).toHaveBeenCalledWith('/finance/invoices/i1', { total_amount: '6000.00' });
      expect(result.total_amount).toBe('6000.00');
    });
  });

  // ============ Payments CRUD ============

  describe('recordPayment', () => {
    it('calls POST /finance/payments', async () => {
      const input = { student_id: 'st1', amount: '3000.00', payment_method: 'mpesa' };
      mockPost.mockResolvedValueOnce({ data: { id: 'p1', ...input } });
      const result = await recordPayment(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/payments', input);
      expect(result.id).toBe('p1');
    });
  });

  describe('fetchPayments', () => {
    it('calls GET /finance/payments with params', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'p1' }] });
      const result = await fetchPayments({ paymentMethod: 'mpesa' });
      expect(mockGet).toHaveBeenCalledWith('/finance/payments', {
        params: { paymentMethod: 'mpesa' },
      });
      expect(result).toEqual([{ id: 'p1' }]);
    });
  });

  describe('fetchPaymentById', () => {
    it('calls GET /finance/payments/:id', async () => {
      mockGet.mockResolvedValueOnce({ data: { id: 'p1', amount: 3000 } });
      const result = await fetchPaymentById('p1');
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/p1');
      expect(result.amount).toBe(3000);
    });
  });

  // ============ Refunds ============

  describe('processRefund', () => {
    it('calls POST /finance/refunds with an exact decimal STRING amount', async () => {
      const input = { payment_id: 'p1', amount: '1000.00', reason: 'Overpayment' };
      mockPost.mockResolvedValueOnce({ data: { id: 'ref1', ...input } });
      const result = await processRefund(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/refunds', input);
      // CreateRefundDto.amount is @IsExactMoney: a JSON number is a 400.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(typeof body.amount).toBe('string');
      expect(result.id).toBe('ref1');
    });

    it('normalises a number that slipped past the type and refuses an inexact one', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'ref2' } });
      await processRefund({
        payment_id: 'p1',
        amount: 1000 as unknown as string,
        reason: 'Overpayment',
      });
      expect(mockPost).toHaveBeenCalledWith('/finance/refunds', {
        payment_id: 'p1', amount: '1000.00', reason: 'Overpayment',
      });
      await expect(
        processRefund({ payment_id: 'p1', amount: '10.005', reason: 'Overpayment' })
      ).rejects.toThrow();
    });
  });

  describe('fetchRefunds', () => {
    it('calls GET /finance/refunds with params', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'ref1' }] });
      const result = await fetchRefunds({ status: 'approved', limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/finance/refunds', {
        params: { status: 'approved', limit: 10 },
      });
      expect(result).toEqual([{ id: 'ref1' }]);
    });

    it('works without params', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchRefunds();
      expect(mockGet).toHaveBeenCalledWith('/finance/refunds', { params: undefined });
    });
  });

  // ============ Reconciliation Extended ============

  describe('fetchUnpaidInvoicesForReconciliation', () => {
    it('calls GET /finance/invoices/unpaid', async () => {
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{ id: 'i1' }],
          meta: { hasMore: false, nextCursor: null, total: 1, limit: 100 },
        },
      });
      const result = await fetchUnpaidInvoicesForReconciliation();
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/unpaid', {
        params: { limit: 100 },
      });
      expect(result).toEqual([{ id: 'i1' }]);
    });
  });

  describe('autoMatchPayments', () => {
    it('calls POST /finance/reconciliation/auto-match', async () => {
      mockPost.mockResolvedValueOnce({ data: { matched: 5, unmatched: 2 } });
      const result = await autoMatchPayments();
      expect(mockPost).toHaveBeenCalledWith('/finance/reconciliation/auto-match');
      expect(result).toEqual({ matched: 5, unmatched: 2 });
    });
  });
});
