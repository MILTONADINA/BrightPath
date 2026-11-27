/**
 * Tests for useFinancial hooks (hooks/queries/useFinancial.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  // POST /finance/invoices answers { invoice, items } (invoices.ts:45-52).
  createInvoice: vi.fn().mockResolvedValue({ invoice: { id: 'inv1', total_amount: '1000.00' }, items: [] }),
  recordPayment: vi.fn().mockResolvedValue({ id: 'pay1', amount: '500.00' }),
  fetchStudentInvoices: vi.fn().mockResolvedValue([{ id: 'inv1' }]),
  fetchStudentPayments: vi.fn().mockResolvedValue([{ id: 'pay1' }]),
  getStudentFinancialSummary: vi.fn().mockResolvedValue({ balance: '500.00' }),
  fetchFeeStructures: vi.fn().mockResolvedValue([{ id: 'fee1' }]),
  createFeeStructure: vi.fn().mockResolvedValue({ id: 'fee1', fee_name: 'Tuition' }),
  updateFeeStructure: vi.fn().mockResolvedValue({ id: 'fee1', fee_name: 'Updated' }),
  deleteFeeStructure: vi.fn().mockResolvedValue(undefined),
  getFeeStats: vi.fn().mockResolvedValue({ total: 10000 }),
  cancelInvoice: vi.fn().mockResolvedValue({ id: 'inv1', status: 'cancelled' }),
  updateInvoice: vi.fn().mockResolvedValue({ id: 'inv1' }),
  getPaymentAnalytics: vi.fn().mockResolvedValue({ total: 5000 }),
  getRevenueByMonth: vi.fn().mockResolvedValue([]),
  getOutstandingBalances: vi.fn().mockResolvedValue([]),
  getPaymentMethodBreakdown: vi.fn().mockResolvedValue([]),
  getCollectionRateTrends: vi.fn().mockResolvedValue([]),
  fetchPaymentPlans: vi.fn().mockResolvedValue([]),
  fetchPayments: vi.fn().mockResolvedValue([]),
  fetchOverduePayments: vi.fn().mockResolvedValue([]),
  getPaymentStats: vi.fn().mockResolvedValue({}),
  refundPayment: vi.fn().mockResolvedValue({ id: 'pay1', status: 'refunded' }),
  fetchRefunds: vi.fn().mockResolvedValue([]),
  approveRefund: vi.fn().mockResolvedValue(undefined),
  rejectRefund: vi.fn().mockResolvedValue(undefined),
  fetchTenantPayments: vi.fn().mockResolvedValue([]),
  fetchPaymentHistory: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/api/settings', () => ({
  fetchAcademicYears: vi.fn().mockResolvedValue([{ id: 'ay1', name: '2025' }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useStudentInvoices,
  useStudentPayments,
  useStudentFinancialSummary,
  useFeeStructures,
  useFeeStats,
  useCreateInvoice,
  useUpdateInvoice,
  useCancelInvoice,
  useRecordPayment,
  useCreateFeeStructure,
  useUpdateFeeStructure,
  useDeleteFeeStructure,
  useAcademicYearsDirect,
} from '@/hooks/queries/useFinancial';

import * as financialApi from '@/lib/api/financial';

describe('useFinancial hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useStudentInvoices', () => {
    it('fetches student invoices when studentId is provided', async () => {
      const { result } = renderHook(() => useStudentInvoices('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'inv1' }]);
      expect(financialApi.fetchStudentInvoices).toHaveBeenCalledWith('s1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentInvoices(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentPayments', () => {
    it('fetches student payments', async () => {
      const { result } = renderHook(() => useStudentPayments('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'pay1' }]);
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentPayments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentFinancialSummary', () => {
    it('fetches financial summary', async () => {
      const { result } = renderHook(() => useStudentFinancialSummary('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ balance: '500.00' });
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentFinancialSummary(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useFeeStructures', () => {
    it('fetches fee structures', async () => {
      const { result } = renderHook(() => useFeeStructures(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'fee1' }]);
    });

    it('fetches fee structures with filters', async () => {
      const { result } = renderHook(() => useFeeStructures('ay1', 'gl1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.fetchFeeStructures).toHaveBeenCalledWith('ay1', 'gl1');
    });
  });

  describe('useFeeStats', () => {
    it('fetches fee stats for tenant', async () => {
      const { result } = renderHook(() => useFeeStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.getFeeStats).toHaveBeenCalledWith('t1');
    });
  });

  describe('useAcademicYearsDirect', () => {
    it('fetches academic years', async () => {
      const { result } = renderHook(() => useAcademicYearsDirect(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'ay1', name: '2025' }]);
    });
  });

  describe('useCreateInvoice', () => {
    it('creates an invoice', async () => {
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });
      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          academic_year_id: 'ay1',
          due_date: '2026-06-30',
          items: [],
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.createInvoice).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1' }),
        'u1',
      );
    });
  });

  describe('useUpdateInvoice', () => {
    it('updates an invoice', async () => {
      const { result } = renderHook(() => useUpdateInvoice(), { wrapper });
      await act(async () => {
        result.current.mutate({ invoiceId: 'inv1', data: { notes: 'updated' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.updateInvoice).toHaveBeenCalled();
    });
  });

  describe('useCancelInvoice', () => {
    it('cancels an invoice', async () => {
      const { result } = renderHook(() => useCancelInvoice(), { wrapper });
      await act(async () => {
        result.current.mutate('inv1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.cancelInvoice).toHaveBeenCalledWith('inv1', 't1');
    });
  });

  describe('useRecordPayment', () => {
    it('records a payment', async () => {
      const { result } = renderHook(() => useRecordPayment(), { wrapper });
      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          amount: '500.00',
          invoice_id: 'inv1',
          payment_method: 'cash',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.recordPayment).toHaveBeenCalled();
    });
  });

  describe('useCreateFeeStructure', () => {
    it('creates a fee structure', async () => {
      const { result } = renderHook(() => useCreateFeeStructure(), { wrapper });
      await act(async () => {
        result.current.mutate({
          academic_year_id: 'ay1',
          name: 'Tuition',
          category: 'tuition',
          amount: '25000.00',
          billing_frequency: 'per_term',
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.createFeeStructure).toHaveBeenCalled();
    });
  });

  describe('useUpdateFeeStructure', () => {
    it('updates a fee structure', async () => {
      const { result } = renderHook(() => useUpdateFeeStructure(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'fee1', data: { name: 'Updated' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.updateFeeStructure).toHaveBeenCalledWith('fee1', { name: 'Updated' });
    });
  });

  describe('useDeleteFeeStructure', () => {
    it('deletes a fee structure', async () => {
      const { result } = renderHook(() => useDeleteFeeStructure(), { wrapper });
      await act(async () => {
        result.current.mutate('fee1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(financialApi.deleteFeeStructure).toHaveBeenCalledWith('fee1');
    });
  });
});
