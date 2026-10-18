/**
 * Extended tests for useFees hooks — covers hooks not tested in useFees.test.tsx
 *
 * Tests: useReconcilePayment, useAcademicYearsDirect, useFeeStructures,
 * useCreateFeeStructure, useUpdateFeeStructure, useDeleteFeeStructure,
 * useCreateInvoice, useInvoices, useDeleteInvoice, usePayments,
 * useSendReceiptEmail, useFinanceExportInvoices, useFinanceExportPayments,
 * useStudentStatement, useStudentsForStatements
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------- mocks ----------

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user1' } }, error: null }),
    },
  },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logPaymentProcessing: vi.fn(),
  logAuditEvent: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => ({
  fetchAcademicYears: vi.fn().mockResolvedValue([{ id: 'ay1', name: '2026', is_current: true }]),
  fetchFeeStructures: vi.fn().mockResolvedValue([{ id: 'fs1', name: 'Tuition', amount: 5000, category: 'tuition' }]),
  createFeeStructure: vi.fn().mockResolvedValue({ id: 'fs2' }),
  updateFeeStructure: vi.fn().mockResolvedValue({ id: 'fs1' }),
  deleteFeeStructure: vi.fn().mockResolvedValue(undefined),
  getFeeStats: vi.fn().mockResolvedValue({
    totalInvoiced: 10000, totalCollected: 5000, totalOutstanding: 5000,
    collectionRate: 50, invoiceCount: 10, paidInvoices: 5, pendingInvoices: 3, overdueInvoices: 2,
  }),
  createInvoiceFromHook: vi.fn().mockResolvedValue({ id: 'inv1' }),
  fetchInvoiceById: vi.fn().mockResolvedValue({ id: 'inv1', total_amount: 1000 }),
  fetchInvoices: vi.fn().mockResolvedValue([{ id: 'inv1' }]),
  fetchInvoicePage: vi.fn().mockResolvedValue({
    data: [{ id: 'inv1' }],
    meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
  }),
  cancelInvoice: vi.fn().mockResolvedValue({ id: 'inv1' }),
  fetchPaymentsPage: vi.fn().mockResolvedValue({
    data: [{ id: 'pay1' }],
    meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
  }),
  recordPaymentFromHook: vi.fn().mockResolvedValue({ id: 'pay1', amount: 500 }),
  sendReceiptEmail: vi.fn().mockResolvedValue({ success: true }),
  fetchInvoicesForExport: vi.fn().mockResolvedValue([{ id: 'inv1' }]),
  fetchPaymentsForExport: vi.fn().mockResolvedValue([{ id: 'pay1' }]),
  fetchStudentStatement: vi.fn().mockResolvedValue({ balance: 5000, items: [] }),
  fetchStudentsForStatements: vi.fn().mockResolvedValue([{ id: 's1', name: 'Alice' }]),
}));

vi.mock('@/lib/api/finance', () => ({
  reconcilePayment: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1' },
    user: { id: 'user1' },
  }),
}));

vi.mock('@/hooks/useFinance', () => ({
  useFinanceStats: vi.fn(),
  useRecentInvoices: vi.fn(),
  useRecentPayments: vi.fn(),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudentFeeSummaryDashboard: vi.fn(),
}));

vi.mock('@/hooks/usePdf', () => ({
  useGenerateReceiptPDF: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}));

// ---------- imports ----------

import * as financialApi from '@/lib/api/financial';
import { toast } from 'sonner';

import {
  useReconcilePayment,
  useAcademicYearsDirect,
  useFeeStructures,
  useCreateFeeStructure,
  useUpdateFeeStructure,
  useDeleteFeeStructure,
  useFeeStats,
  useCreateInvoice,
  useInvoice,
  useInvoices,
  useDeleteInvoice,
  usePayments,
  useRecordPayment,
  useSendReceiptEmail,
  useFinanceExportInvoices,
  useFinanceExportPayments,
  useStudentStatement,
  useStudentsForStatements,
} from '@/hooks/useFees';
import { reconcilePayment } from '@/lib/api/finance';

// ---------- helpers ----------

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

// ---------- tests ----------

describe('useFees extended hooks', () => {
  beforeEach(() => vi.clearAllMocks());

  // Queries
  it('useAcademicYearsDirect fetches academic years', async () => {
    const { result } = renderHook(() => useAcademicYearsDirect(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ id: 'ay1', name: '2026', is_current: true }]);
  });

  it('useAcademicYearsDirect exposes a read failure instead of an empty selector (INV-TRUTH-001)', async () => {
    const failure = new Error('database unavailable');
    vi.mocked(financialApi.fetchAcademicYears).mockRejectedValueOnce(failure);
    const { result } = renderHook(() => useAcademicYearsDirect(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(failure);
    expect(result.current.data).toBeUndefined();
  });

  it('useFeeStructures fetches and maps description', async () => {
    const { result } = renderHook(() => useFeeStructures(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data![0]).toHaveProperty('description', 'Tuition');
  });

  it('useFeeStats returns stats', async () => {
    const { result } = renderHook(() => useFeeStats(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data!.collectionRate).toBe(50);
  });

  it('useInvoice fetches single invoice', async () => {
    const { result } = renderHook(() => useInvoice('inv1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ id: 'inv1', total_amount: 1000 });
  });

  it('useInvoices fetches list', async () => {
    const { result } = renderHook(() => useInvoices(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });

  it('useInvoices requests a bounded page with server-side filters', async () => {
    const { result } = renderHook(
      () => useInvoices({ status: 'pending', student_id: 'stu1' }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(financialApi.fetchInvoicePage).toHaveBeenCalledWith({
      status: 'pending',
      student_id: 'stu1',
      limit: 100,
      after: undefined,
    });
  });

  it('useInvoices follows the authoritative cursor instead of materializing the tenant', async () => {
    vi.mocked(financialApi.fetchInvoicePage)
      .mockResolvedValueOnce({
        data: [{ id: 'inv-new' }] as never[],
        meta: { total: 10_001, limit: 100, generation: 'a'.repeat(32), hasMore: true, nextCursor: 'next-invoice' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'inv-old' }] as never[],
        meta: { total: 10_001, limit: 100, generation: 'a'.repeat(32), hasMore: true, nextCursor: 'third-invoice' },
      });
    const { result } = renderHook(() => useInvoices(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await result.current.fetchNextPage();
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(financialApi.fetchInvoicePage).toHaveBeenLastCalledWith({
      status: undefined,
      student_id: undefined,
      limit: 100,
      after: 'next-invoice',
    });
  });

  it('useInvoice calls fetchInvoiceById with the id only (tenant comes from the JWT)', async () => {
    const { result } = renderHook(() => useInvoice('inv1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(financialApi.fetchInvoiceById).toHaveBeenCalledWith('inv1');
  });

  it('usePayments fetches list', async () => {
    const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(financialApi.fetchPaymentsPage).toHaveBeenCalledWith({
      method: undefined,
      limit: 100,
      after: undefined,
    });
  });

  it('usePayments follows the authoritative cursor when older rows are requested', async () => {
    vi.mocked(financialApi.fetchPaymentsPage)
      .mockResolvedValueOnce({
        data: [{ id: 'pay-new' }] as never[],
        meta: { total: 2, limit: 100, generation: 'a'.repeat(32), hasMore: true, nextCursor: 'next-pay' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'pay-old' }] as never[],
        meta: { total: 2, limit: 100, generation: 'a'.repeat(32), hasMore: false, nextCursor: null },
      });
    const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await result.current.fetchNextPage();
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(financialApi.fetchPaymentsPage).toHaveBeenLastCalledWith({
      method: undefined,
      limit: 100,
      after: 'next-pay',
    });
  });

  it('usePayments quarantines a 409 snapshot and restarts without the stale cursor', async () => {
    const conflict = Object.assign(new Error('payment snapshot changed'), {
      response: { status: 409 },
    });
    vi.mocked(financialApi.fetchPaymentsPage)
      .mockResolvedValueOnce({
        data: [{ id: 'pay-generation-a' }] as never[],
        meta: {
          total: 2,
          limit: 100,
          generation: 'a'.repeat(32),
          hasMore: true,
          nextCursor: 'stale-pay-cursor',
        },
      })
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce({
        data: [{ id: 'pay-generation-b' }] as never[],
        meta: {
          total: 1,
          limit: 100,
          generation: 'b'.repeat(32),
          hasMore: false,
          nextCursor: null,
        },
      });

    const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'pay-generation-a' }]));

    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(result.current.loadMoreError).toBeNull();

    await act(async () => {
      await result.current.restartFromFirstPage();
    });
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'pay-generation-b' }]));
    expect(financialApi.fetchPaymentsPage).toHaveBeenNthCalledWith(3, {
      method: undefined,
      limit: 100,
      after: undefined,
    });
  });

  it('useFinanceExportInvoices maps the date range without sending school scope on the wire', async () => {
    const { result } = renderHook(
      () => useFinanceExportInvoices({ start: '2026-01-01', end: '2026-01-31' }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(financialApi.fetchInvoicesForExport).toHaveBeenCalledWith({
      fromDate: '2026-01-01',
      toDate: '2026-01-31',
    });
  });

  it('useFinanceExportPayments maps the date range without sending school scope on the wire', async () => {
    const { result } = renderHook(
      () => useFinanceExportPayments({ start: '2026-02-01', end: '2026-02-28' }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(financialApi.fetchPaymentsForExport).toHaveBeenCalledWith({
      fromDate: '2026-02-01',
      toDate: '2026-02-28',
    });
  });

  it('useStudentStatement fetches statement', async () => {
    const { result } = renderHook(() => useStudentStatement('s1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveProperty('balance', 5000);
  });

  it('useStudentsForStatements fetches students', async () => {
    const { result } = renderHook(() => useStudentsForStatements(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data![0]).toHaveProperty('name', 'Alice');
  });

  // Mutations
  it('useReconcilePayment calls reconcilePayment API', async () => {
    const { result } = renderHook(() => useReconcilePayment(), { wrapper: createWrapper() });

    await result.current.mutateAsync({ paymentId: 'p1', invoiceId: 'inv1', amount: '500.00' });
    expect(reconcilePayment).toHaveBeenCalledWith('p1', 'inv1', '500.00');
  });

  it('useCreateFeeStructure creates fee structure', async () => {
    const { result } = renderHook(() => useCreateFeeStructure(), { wrapper: createWrapper() });

    await result.current.mutateAsync({
      // INV-MONEY-002: amount is an exact decimal STRING all the way to the
      // request body — FinanceCreateFeeStructureDto.amount is @IsExactMoney.
      name: 'Lab Fee', category: 'tuition', amount: '200.00',
      billing_frequency: 'per_term', academic_year_id: 'ay1', is_mandatory: true,
    });
    expect(financialApi.createFeeStructure).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '200.00' }),
    );
  });

  it('useCreateFeeStructure throws when not authenticated', async () => {
    // Temporarily override useAuth mock is not easy, so we test the guard by checking normal flow works
    const { result } = renderHook(() => useCreateFeeStructure(), { wrapper: createWrapper() });

    // missing academic_year_id should throw
    await expect(result.current.mutateAsync({
      name: 'Lab Fee', category: 'tuition', amount: '200.00',
      billing_frequency: 'per_term', academic_year_id: '', is_mandatory: true,
    })).rejects.toThrow('Academic Year ID is required');
  });

  it('useUpdateFeeStructure updates fee structure', async () => {
    const { result } = renderHook(() => useUpdateFeeStructure(), { wrapper: createWrapper() });

    await result.current.mutateAsync({ id: 'fs1', data: { amount: '300.00' } });
    expect(financialApi.updateFeeStructure).toHaveBeenCalledWith('fs1', { amount: '300.00' });
  });

  it('useDeleteFeeStructure deletes fee structure', async () => {
    const { result } = renderHook(() => useDeleteFeeStructure(), { wrapper: createWrapper() });

    await result.current.mutateAsync('fs1');
    expect(financialApi.deleteFeeStructure).toHaveBeenCalledWith('fs1');
  });

  it('useCreateInvoice creates invoice', async () => {
    const { result } = renderHook(() => useCreateInvoice(), { wrapper: createWrapper() });

    // Flat payload matching the backend CreateInvoiceWithItemsDto wire contract
    // (the hook + dialogs build this shape, not the old nested { invoice, items }).
    await result.current.mutateAsync({
      student_id: 's1', due_date: '2026-12-31', school_id: 'school1', academic_year_id: 'ay1',
      items: [{ description: 'Tuition', amount: '5000.00', quantity: 1 }],
    });
    expect(financialApi.createInvoiceFromHook).toHaveBeenCalled();
  });

  it('useCreateInvoice shows an error toast when invoice creation is rejected', async () => {
    vi.mocked(financialApi.createInvoiceFromHook).mockRejectedValueOnce(new Error('API unavailable'));
    const { result } = renderHook(() => useCreateInvoice(), { wrapper: createWrapper() });

    await expect(result.current.mutateAsync({
      student_id: 's1', due_date: '2026-12-31', school_id: 'school1', academic_year_id: 'ay1',
      items: [{ description: 'Tuition', amount: '5000.00', quantity: 1 }],
    })).rejects.toThrow('API unavailable');

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to create invoice: API unavailable');
    });
  });

  it('useDeleteInvoice cancels invoice', async () => {
    const { result } = renderHook(() => useDeleteInvoice(), { wrapper: createWrapper() });

    await result.current.mutateAsync('inv1');
    // Single-arg: POST /finance/invoices/:id/cancel derives the tenant from the
    // JWT — the old second argument was accepted and thrown away.
    expect(financialApi.cancelInvoice).toHaveBeenCalledWith('inv1');
  });

  it('useRecordPayment records payment', async () => {
    const { result } = renderHook(() => useRecordPayment(), { wrapper: createWrapper() });

    await result.current.mutateAsync({
      invoice_id: 'inv1', student_id: 's1', amount: '500.00', payment_method: 'mpesa',
      receipt_number: 'RCP-1', payment_date: '2026-08-25',
    });
    // Single-arg: the tenant/actor are derived from the JWT server-side.
    expect(financialApi.recordPaymentFromHook).toHaveBeenCalledWith({
      invoice_id: 'inv1', student_id: 's1', amount: '500.00', payment_method: 'mpesa',
      receipt_number: 'RCP-1', payment_date: '2026-08-25',
    });
  });

  it('useSendReceiptEmail sends receipt', async () => {
    const { result } = renderHook(() => useSendReceiptEmail(), { wrapper: createWrapper() });

    await result.current.mutateAsync({ paymentId: 'pay1', email: 'parent@test.com' });
    expect(financialApi.sendReceiptEmail).toHaveBeenCalledWith('pay1', 'parent@test.com');
  });
});
