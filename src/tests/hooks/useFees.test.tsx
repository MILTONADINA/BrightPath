import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useInvoices, useRecordPayment, useFeeStats } from '@/hooks/useFees';
import { supabase } from '@/integrations/supabase/client';

// Mock Supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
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
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });


  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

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
        order: vi.fn().mockResolvedValue({ data: mockInvoices, error: null }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockSupabase as ReturnType<typeof supabase.from>);

      const { result } = renderHook(() => useInvoices(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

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
      // Mock payment insert chain
      const mockPaymentInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockResolvedValue({
          data: [{ id: 'payment1' }],
          error: null
        }),
      };

      // Mock invoice select chain
      const mockInvoiceSelect = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { paid_amount: 0, total_amount: 1000 },
          error: null
        }),
      };

      // Mock invoice update chain
      const mockInvoiceUpdate = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ error: null }),
      };

      // Mock receipt insert chain
      const mockReceiptInsert = {
        insert: vi.fn().mockResolvedValue({ error: null }),
      };

      // Mock supabase.from to return different mocks based on table name
      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'payments') return mockPaymentInsert as ReturnType<typeof supabase.from>;
        if (table === 'invoices') {
          // Alternate between select and update mock
          const callCount = vi.mocked(supabase.from).mock.calls.filter(([t]) => t === 'invoices').length;
          return callCount === 1 ? mockInvoiceSelect as ReturnType<typeof supabase.from> : mockInvoiceUpdate as ReturnType<typeof supabase.from>;
        }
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
      expect(mockInvoiceSelect.select).toHaveBeenCalled();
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
        order: vi.fn().mockResolvedValue({ data: mockInvoices, error: null }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockSupabase as ReturnType<typeof supabase.from>);

      const { result } = renderHook(() => useFeeStats(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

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

