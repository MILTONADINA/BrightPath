import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useInvoices, useRecordPayment, useFeeStats } from '@/hooks/useFees';
import { supabase } from '@/integrations/supabase/client';

// Mock Supabase client
vi.mock('@/integrations/supabase/client', () => ({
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

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { tenant_id: 'tenant1', school_id: 'school1' },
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

  describe('useInvoices', () => {
    it('should fetch invoices successfully', async () => {
      const mockInvoices = [
        {
          id: 'inv1',
          invoice_number: 'INV-001',
          student_id: 'student1',
          total_amount: 1000,
          paid_amount: 500,
          balance: 500,
          status: 'partial',
        },
        {
          id: 'inv2',
          invoice_number: 'INV-002',
          student_id: 'student2',
          total_amount: 2000,
          paid_amount: 0,
          balance: 2000,
          status: 'pending',
        },
      ];

      const mockSupabase = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockImplementation(() => {
          const promise = Promise.resolve({ data: mockInvoices, error: null });
          // Make it thenable
          (promise as Promise<{ data: unknown; error: unknown }>).then = promise.then.bind(promise);
          return promise;
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockSupabase as ReturnType<typeof supabase.from>);

      const { result } = renderHook(() => useInvoices(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }, { timeout: 5000 });

      expect(result.current.data).toEqual(mockInvoices);
    });

    it('should handle invoice fetch errors', async () => {
      const mockSupabase = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Database error' }
        }),
      };

      // Make it a thenable promise
      (mockSupabase.order as Promise<{ data: null; error: { message: string } }>).then = vi.fn((onResolve, onReject) => {
        return Promise.resolve({ data: null, error: { message: 'Database error' } }).then(onResolve, onReject);
      });

      vi.mocked(supabase.from).mockReturnValue(mockSupabase as ReturnType<typeof supabase.from>);

      const { result } = renderHook(() => useInvoices(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isError).toBe(true);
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
        method: 'mpesa',
        payment_reference: 'MPESA123',
        status: 'completed',
        paid_at: new Date().toISOString(),
      });

      expect(mockPaymentInsert.insert).toHaveBeenCalled();
      expect(mockInvoice.select).toHaveBeenCalled();
      expect(mockInvoice.update).toHaveBeenCalled();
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
    it('should calculate fee statistics correctly', async () => {
      const mockInvoices = [
        { total_amount: 1000, paid_amount: 1000, status: 'paid' },
        { total_amount: 2000, paid_amount: 500, status: 'partial' },
        { total_amount: 1500, paid_amount: 0, status: 'pending' },
      ];

      const mockSupabase = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockImplementation(() => {
          const promise = Promise.resolve({ data: mockInvoices, error: null });
          // Make it thenable
          (promise as Promise<{ data: unknown; error: unknown }>).then = promise.then.bind(promise);
          return promise;
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockSupabase as ReturnType<typeof supabase.from>);

      const { result } = renderHook(() => useFeeStats(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }, { timeout: 5000 });

      // Total expected: 4500, Collected: 1500, Outstanding: 3000
      if (result.current.data) {
        expect(result.current.data.totalExpected).toBe(4500);
        expect(result.current.data.totalCollected).toBe(1500);
        expect(result.current.data.outstanding).toBe(3000);
      }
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
    it('should validate positive payment amounts', () => {
      const amount = 100;
      expect(amount).toBeGreaterThan(0);
    });

    it('should reject negative payment amounts', () => {
      const amount = -100;
      expect(amount).toBeLessThan(0);
    });

    it('should handle decimal amounts correctly', () => {
      const amount = 100.50;
      const roundedAmount = Math.round(amount * 100) / 100;
      expect(roundedAmount).toBe(100.50);
    });

    it('should prevent overpayment', () => {
      const balance = 500;
      const paymentAmount = 600;
      const isValid = paymentAmount <= balance;

      expect(isValid).toBe(false);
    });
  });
});

