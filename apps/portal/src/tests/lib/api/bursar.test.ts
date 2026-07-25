/**
 * Tests for lib/api/bursar.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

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
  fetchBursarStats,
  fetchRecentPayments,
  fetchPayments,
  createPayment,
  reconcilePayment,
  fetchOutstandingAccounts,
  fetchInvoices,
  fetchInvoiceById,
  createInvoice,
  updateInvoice,
  getStudentFinancialSummary,
} from '@/lib/api/bursar';

describe('api/bursar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- Stats ----

  it('fetchBursarStats calls GET /finance/stats', async () => {
    // The wire shape is the backend's InvoiceStats (invoice-stats.helper.ts),
    // NOT BursarStats — fetchBursarStats maps between them. Mocking the mapped
    // shape here made the test pass while the real endpoint's fields went
    // unmapped, which is the exact drift R48 fixed in the implementation.
    mockGet.mockResolvedValue({
      data: {
        totalInvoiced: 100000,
        totalCollected: 75000,
        totalPending: 25000,
        totalInvoices: 40,
        paidCount: 30,
        pendingCount: 10,
        overdueCount: 0,
      },
    });
    const result = await fetchBursarStats();
    expect(mockGet).toHaveBeenCalledWith('/finance/stats');
    expect(result.totalExpected).toBe(100000);
    expect(result.collectionRate).toBe(75);
  });

  // ---- Payments ----

  it('fetchRecentPayments calls GET /finance/payments with limit', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1', amount: 1000 }] });
    // First arg is the tenant id (derived server-side, not sent); limit is 2nd.
    const result = await fetchRecentPayments('t1', 5);
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', { params: { limit: 5 } });
    expect(result).toHaveLength(1);
  });

  it('fetchRecentPayments uses default limit of 20', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchRecentPayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', { params: { limit: 20 } });
  });

  it('fetchPayments calls GET /finance/payments with optional filters', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
    const result = await fetchPayments('s1', 'completed', 'mpesa');
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', {
      params: { student_id: 's1', status: 'completed', method: 'mpesa' },
    });
    expect(result).toHaveLength(1);
  });

  it('createPayment calls POST /finance/payments', async () => {
    mockPost.mockResolvedValue({ data: { id: 'p2', amount: 2000, student_id: 's1' } });
    const result = await createPayment({
      student_id: 's1',
      amount: 2000,
      invoice_id: 'inv1',
      created_at: '2026-01-01T00:00:00Z',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/payments',
      expect.objectContaining({ amount: 2000, student_id: 's1' })
    );
    expect(result.id).toBe('p2');
  });

  it('reconcilePayment calls POST /finance/payments/:id/reconcile', async () => {
    mockPost.mockResolvedValue({ data: { id: 'p1', status: 'reconciled' } });
    const result = await reconcilePayment('p1', 'RCT-001');
    expect(mockPost).toHaveBeenCalledWith('/finance/payments/p1/reconcile', {
      receiptNumber: 'RCT-001',
    });
    expect(result.id).toBe('p1');
  });

  // ---- Invoices ----

  // R24-01: outstanding accounts must hit the dedicated /unpaid endpoint (which
  // filters status IN [pending,partial,overdue] server-side). The old
  // ?status=pending,partial,overdue exact-match path always returned [].
  it('fetchOutstandingAccounts calls GET /finance/invoices/unpaid', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'inv1', status: 'pending' }] });
    const result = await fetchOutstandingAccounts('t1', 10);
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices/unpaid');
    expect(result).toHaveLength(1);
  });

  // R24-01: the backend returns raw `invoices` rows (total_amount / amount_paid).
  // The api client maps them onto the portal shape (total_amount / paid_amount)
  // so the dashboard renders a real, non-zero balance instead of 0.
  it('fetchOutstandingAccounts maps total_amount and amount_paid onto the portal shape', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'inv1', status: 'pending', total_amount: '5000', amount_paid: '1500' },
      ],
    });
    const result = await fetchOutstandingAccounts('t1');
    expect(result[0].total_amount).toBe(5000);
    expect(result[0].paid_amount).toBe(1500);
    // balance the dashboard computes = total_amount - paid_amount
    expect(result[0].total_amount - result[0].paid_amount).toBe(3500);
  });

  it('fetchOutstandingAccounts applies the client-side limit', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'a', status: 'pending' },
        { id: 'b', status: 'partial' },
        { id: 'c', status: 'overdue' },
      ],
    });
    const result = await fetchOutstandingAccounts('t1', 2);
    expect(result).toHaveLength(2);
  });

  it('fetchInvoices calls GET /finance/invoices with optional filters', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'inv1' }] });
    await fetchInvoices('s1', 'paid');
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
      params: { student_id: 's1', status: 'paid' },
    });
  });

  it('fetchInvoiceById calls GET /finance/invoices/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'inv1', total_amount: 5000 } });
    const result = await fetchInvoiceById('inv1');
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1');
    expect(result.total_amount).toBe(5000);
  });

  it('createInvoice calls POST /finance/invoices', async () => {
    mockPost.mockResolvedValue({ data: { id: 'inv2', student_id: 's1', total_amount: 3000 } });
    const result = await createInvoice({
      student_id: 's1',
      total_amount: 3000,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/invoices',
      expect.objectContaining({ student_id: 's1', total_amount: 3000 })
    );
    expect(result.id).toBe('inv2');
  });

  it('updateInvoice calls PATCH /finance/invoices/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'inv1', status: 'paid' } });
    const result = await updateInvoice('inv1', { status: 'paid' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/invoices/inv1', { status: 'paid' });
    expect(result.status).toBe('paid');
  });

  // ---- Student Financial Summary ----

  it('getStudentFinancialSummary calls GET /finance/students/:id/summary', async () => {
    mockGet.mockResolvedValue({
      data: { totalDue: 10000, totalPaid: 7000, balance: 3000, invoices: [], payments: [] },
    });
    const result = await getStudentFinancialSummary('s1');
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/summary');
    expect(result.totalDue).toBe(10000);
    expect(result.balance).toBe(3000);
  });
});
