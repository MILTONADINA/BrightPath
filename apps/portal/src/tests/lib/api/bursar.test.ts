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
    mockGet.mockResolvedValue({
      data: {
        totalExpected: 100000,
        totalCollected: 75000,
        outstanding: 25000,
        collectionRate: 75,
        paidInvoices: 30,
        pendingInvoices: 10,
        todayCollections: 5000,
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
    const result = await fetchRecentPayments(5);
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

  it('fetchOutstandingAccounts calls GET /finance/invoices with outstanding statuses', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'inv1', status: 'pending' }] });
    const result = await fetchOutstandingAccounts(10);
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
      params: { status: 'pending,partial,overdue', limit: 10 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchInvoices calls GET /finance/invoices with optional filters', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'inv1' }] });
    await fetchInvoices('s1', 'paid');
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
      params: { student_id: 's1', status: 'paid' },
    });
  });

  it('fetchInvoiceById calls GET /finance/invoices/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'inv1', amount: 5000 } });
    const result = await fetchInvoiceById('inv1');
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1');
    expect(result.amount).toBe(5000);
  });

  it('createInvoice calls POST /finance/invoices', async () => {
    mockPost.mockResolvedValue({ data: { id: 'inv2', student_id: 's1', amount: 3000 } });
    const result = await createInvoice({
      student_id: 's1',
      amount: 3000,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/invoices',
      expect.objectContaining({ student_id: 's1', amount: 3000 })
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
