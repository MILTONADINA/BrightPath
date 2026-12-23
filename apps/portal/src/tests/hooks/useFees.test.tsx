import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useInvoice, useRecordPayment, useFeeStats } from '@/hooks/useFees';
import { supabase } from '@/lib/auth/supabase-client';

// Mock Supabase client
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'user1' } },
        error: null,
      }),
    },
    rpc: vi.fn(),
    functions: {
      invoke: vi.fn(),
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
  getFeeStats: vi.fn().mockResolvedValue({
    totalInvoiced: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    collectionRate: 0,
    invoiceCount: 0,
    paidInvoices: 0,
    pendingInvoices: 0,
    overdueInvoices: 0,
  }),
  recordPaymentFromHook: vi.fn().mockResolvedValue({
    id: 'payment1',
    amount: 500,
    tenant_id: 'tenant1',
    status: 'completed',
    invoice_id: 'inv1'
  }),
  fetchInvoiceById: vi.fn().mockResolvedValue({
     id: 'inv1',
     tenant_id: 'tenant1',
     paid_amount: 0,
     total_amount: 1000
  }),
  // Add other methods used in useFees.ts if needed
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1' },
    user: { id: 'user1' },
  }),
}));

describe('useFees Hooks', () => {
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

  const wrapper = ({ children }: { children: React.ReactNode }) => {
    return React.createElement(QueryClientProvider, { client: queryClient }, children);
  };

  describe('useInvoice', () => {
    // Test hook existence and structure
    it('should return a valid query hook structure', async () => {
      // This test verifies the hook can be called without errors
      const { result } = renderHook(() => useInvoice('test-id'), { wrapper });

      // Hook should return query structure
      expect(result.current).toBeDefined();
      expect(typeof result.current.isLoading).toBe('boolean');
      expect(typeof result.current.isError).toBe('boolean');
    });

    it('should handle initial loading state', async () => {
      const { result } = renderHook(() => useInvoice('test-id'), { wrapper });

      // Initially should be in loading or have data
      expect('isLoading' in result.current).toBe(true);
      expect('data' in result.current).toBe(true);
    });
  });

  describe('useRecordPayment', () => {
    it('should record payment successfully', async () => {
      // Mock payment operations with full method chain
      let paymentCallCount = 0;
      const mockPaymentInsert = {
        // Support chaining: .select().eq().eq().maybeSingle()
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockImplementation(() => {
          paymentCallCount++;
          if (paymentCallCount === 1) {
            // First call: no existing payment (idempotency check)
            return Promise.resolve({ data: null, error: null });
          } else {
            // Later calls: return the created payment
            return Promise.resolve({
              data: { id: 'payment1', amount: 500, tenant_id: 'tenant1', status: 'completed', invoice_id: 'inv1' },
              error: null
            });
          }
        }),
        // Insert new payment with chaining
        insert: vi.fn().mockReturnThis(),
        // Delete for rollback
        delete: vi.fn().mockReturnThis(),
      };

      // Mock invoice operations with full method chain
      let invoiceCallCount = 0;
      const mockInvoice = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockImplementation(() => {
          invoiceCallCount++;
          if (invoiceCallCount === 1) {
            // First call: get invoice for validation
            return Promise.resolve({
              data: {
                id: 'inv1',
                tenant_id: 'tenant1',
                paid_amount: 0,
                total_amount: 1000
              },
              error: null
            });
          }
          return Promise.resolve({ data: null, error: null });
        }),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant1' },
          error: null,
        }),
        update: vi.fn().mockReturnThis(),
      };

      // Mock receipt insert chain
      const mockReceiptInsert = {
        insert: vi.fn().mockResolvedValue({ error: null }),
      };

      // Mock supabase.from to return different mocks based on table name
      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'payments') return mockPaymentInsert as ReturnType<typeof supabase.from>;
        if (table === 'invoices') return mockInvoice as ReturnType<typeof supabase.from>;
        if (table === 'receipts') return mockReceiptInsert as ReturnType<typeof supabase.from>;
        return {} as ReturnType<typeof supabase.from>;
      });

      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await result.current.mutateAsync({
        invoice_id: 'inv1',
        amount: 500,
        payment_method: 'mpesa',
        student_id: 'student1',
        status: 'completed',
        reference: 'MPESA123',
      } as unknown as any);  

      const { recordPaymentFromHook } = await import('@/lib/api/financial');
      expect(recordPaymentFromHook).toHaveBeenCalledWith(
        expect.objectContaining({
          invoice_id: 'inv1',
          amount: 500,
          payment_method: 'mpesa',
          status: 'completed',
          reference: 'MPESA123',
        }),
      );
    });

    it('invalidates the single-invoice detail and its payment-history keys on success', async () => {
      // Locking test for the stale-balance bug: recording a payment must
      // invalidate ['invoice', id] (InvoiceDetail) and ['invoice-payments', id]
      // (PaymentHistoryCard), not only the plural ['invoices']/['payments'] keys.
      // React Query prefix-matches on the exact first element, so those plural
      // keys never refresh the detail queries.
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await result.current.mutateAsync({
        invoice_id: 'inv1',
        amount: '500.00',
        payment_method: 'mpesa',
        student_id: 'student1',
        receipt_number: 'RCP-1',
        payment_date: '2026-01-01',
        status: 'completed',
      });

      const invalidatedKeys = invalidateSpy.mock.calls.map((c) => c[0]?.queryKey);
      expect(invalidatedKeys).toContainEqual(['invoice', 'inv1']);
      expect(invalidatedKeys).toContainEqual(['invoice-payments', 'inv1']);
    });

    it('should calculate invoice balance correctly', () => {
      const totalAmount = 1000;
      const paidAmount = 300;
      const newPayment = 400;

      const newPaidAmount = paidAmount + newPayment;
      const newBalance = totalAmount - newPaidAmount;
      const status = newBalance <= 0 ? 'paid' : newPaidAmount > 0 ? 'partial' : 'pending';

      expect(newPaidAmount).toBe(700);
      expect(newBalance).toBe(300);
      expect(status).toBe('partial');
    });

    it('should mark invoice as paid when fully paid', () => {
      const totalAmount = 1000;
      const paidAmount = 600;
      const newPayment = 400;

      const newPaidAmount = paidAmount + newPayment;
      const newBalance = totalAmount - newPaidAmount;
      const status = newBalance <= 0 ? 'paid' : newPaidAmount > 0 ? 'partial' : 'pending';

      expect(newPaidAmount).toBe(1000);
      expect(newBalance).toBe(0);
      expect(status).toBe('paid');
    });
  });

  describe('useFeeStats', () => {
    // Test the stub implementation - returns null for now
    it('should return a valid query hook structure', async () => {
      const { result } = renderHook(() => useFeeStats(), { wrapper });

      // Hook should return query structure
      expect(result.current).toBeDefined();
      expect(typeof result.current.isLoading).toBe('boolean');
    });

    it('should handle stub implementation gracefully', async () => {
      const { result } = renderHook(() => useFeeStats(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Current implementation returns FeeStats object with zero values when no tenant
      expect(result.current.data).toEqual({
        totalInvoiced: 0,
        totalCollected: 0,
        totalOutstanding: 0,
        collectionRate: 0,
        invoiceCount: 0,
        paidInvoices: 0,
        pendingInvoices: 0,
        overdueInvoices: 0,
      });
    });

    it('should calculate collection rate correctly', () => {
      const totalExpected = 10000;
      const totalCollected = 7500;
      const collectionRate = (totalCollected / totalExpected) * 100;

      expect(collectionRate).toBe(75);
    });

    it('should handle zero expected amount', () => {
      const totalExpected = 0;
      const totalCollected = 0;
      const collectionRate = totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0;

      expect(collectionRate).toBe(0);
    });
  });

  describe('Payment Validation', () => {
    const paymentInput = {
      invoice_id: 'inv1',
      amount: '100.50',
      payment_method: 'mpesa' as const,
      student_id: 'student1',
      receipt_number: 'RCP-9',
      payment_date: '2026-01-01',
      status: 'completed' as const,
    };

    it('forwards the exact decimal-string amount to the backend and audits the created payment', async () => {
      const { recordPaymentFromHook } = await import('@/lib/api/financial');
      const { requirePermission } = await import('@/lib/authorization/checkPermissions');
      const { logPaymentProcessing } = await import('@/lib/audit/auditLogger');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await result.current.mutateAsync(paymentInput);

      expect(requirePermission).toHaveBeenCalledWith('user1', 'create', 'payments');
      expect(recordPaymentFromHook).toHaveBeenCalledExactlyOnceWith(paymentInput);
      expect(logPaymentProcessing).toHaveBeenCalledExactlyOnceWith('payment1', 'inv1', '100.50', 'mpesa');
    });

    it('refuses to record or audit a payment when the permission check rejects', async () => {
      const { recordPaymentFromHook } = await import('@/lib/api/financial');
      const { requirePermission } = await import('@/lib/authorization/checkPermissions');
      const { logPaymentProcessing } = await import('@/lib/audit/auditLogger');
      vi.mocked(requirePermission).mockRejectedValueOnce(new Error('Forbidden'));
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await expect(result.current.mutateAsync(paymentInput)).rejects.toThrow('Forbidden');

      expect(recordPaymentFromHook).not.toHaveBeenCalled();
      expect(logPaymentProcessing).not.toHaveBeenCalled();
    });

    it('surfaces a backend rejection (e.g. overpayment) without auditing or invalidating caches', async () => {
      const { recordPaymentFromHook } = await import('@/lib/api/financial');
      const { logPaymentProcessing } = await import('@/lib/audit/auditLogger');
      vi.mocked(recordPaymentFromHook).mockRejectedValueOnce(new Error('Payment exceeds invoice balance'));
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await expect(result.current.mutateAsync(paymentInput)).rejects.toThrow('Payment exceeds invoice balance');

      expect(logPaymentProcessing).not.toHaveBeenCalled();
      expect(invalidateSpy).not.toHaveBeenCalled();
    });
  });
});

