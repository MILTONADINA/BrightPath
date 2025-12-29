/**
 * Tests for database transaction handling in mutations
 * Ensures atomicity and rollback on failures
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'user-1' } },
        error: null,
      }),
    },
  },
}));

describe('Database Transaction Tests', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0,
        },
        mutations: {
          retry: false,
          gcTime: 0,
        },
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

  describe('Invoice Creation with Items', () => {
    it('should create invoice and items in a transaction', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock invoice insert
      const mockInvoiceBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: 'invoice-1',
            total_amount: 1000,
            students: { profiles: { email: 'test@example.com' } },
            terms: { name: 'Term 1' }
          },
          error: null,
        }),
      };

      // Mock invoice items insert
      const mockItemsBuilder = {
        insert: vi.fn().mockResolvedValue({
          data: [
            { id: 'item-1', invoice_id: 'invoice-1', amount: 1000 },
          ],
          error: null,
        }),
      };

      // Mock invoice delete (for rollback)
      const mockDeleteBuilder = {
        eq: vi.fn().mockReturnThis(),
        then: vi.fn().mockResolvedValue({ data: null, error: null }),
      };

      // Mock user roles for authorization - must be first
      let invoiceCallCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockImplementation(() => {
              return Promise.resolve({
                data: [{ role: 'finance', school_id: 'school-1' }],
                error: null,
              });
            }),
          } as never;
        }
        if (tableName === 'invoices') {
          invoiceCallCount++;
          if (invoiceCallCount === 1) {
            return mockInvoiceBuilder as never;
          }
          if (invoiceCallCount === 2) {
            // Return delete builder for rollback
            return {
              delete: vi.fn().mockReturnValue(mockDeleteBuilder),
            } as never;
          }
        }
        if (tableName === 'invoice_items') {
          return mockItemsBuilder as never;
        }
        return {} as never;
      });

      const { useCreateInvoice } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });

      await result.current.mutateAsync({
        invoice: {
          student_id: 'student-1',
          due_date: new Date().toISOString(),
          tenant_id: 'tenant-1',
          school_id: 'school-1',
        },
        items: [
          {
            description: 'Tuition',
            amount: 1000,
            quantity: 1,
          },
        ],
      });

      // Verify invoice was created
      expect(mockInvoiceBuilder.insert).toHaveBeenCalled();

      // Verify items were created
      expect(mockItemsBuilder.insert).toHaveBeenCalled();

      // Verify no rollback occurred (success case)
      expect(mockDeleteBuilder.eq).not.toHaveBeenCalled();
    });

    it('should rollback transaction if invoice items creation fails', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock user roles for authorization check
      const mockRolesBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return Promise.resolve({
            data: [{ role: 'finance', school_id: 'school-1' }],
            error: null,
          });
        }),
      };

      // Mock invoice insert (success)
      const mockInvoiceBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: 'invoice-1',
            total_amount: 1000,
            students: { profiles: { email: 'test@example.com' } },
            terms: { name: 'Term 1' }
          },
          error: null,
        }),
      };

      // Mock invoice items insert (failure)
      const mockItemsBuilder = {
        insert: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Database error', code: '23505' },
        }),
      };

      // Mock invoice delete (for rollback) - chainable
      const mockDeleteEq1 = {
        eq: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
      const mockDeleteEq2 = {
        eq: vi.fn().mockReturnValue(mockDeleteEq1),
      };
      const mockInvoiceDeleteBuilder = {
        delete: vi.fn().mockReturnValue(mockDeleteEq2),
      };

      let invoiceCallCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockImplementation(() => {
              return Promise.resolve({
                data: [{ role: 'finance', school_id: 'school-1' }],
                error: null,
              });
            }),
          } as never;
        }
        if (tableName === 'invoices') {
          invoiceCallCount++;
          if (invoiceCallCount === 1) return mockInvoiceBuilder as never;
          if (invoiceCallCount === 2) return mockInvoiceDeleteBuilder as never;
        }
        if (tableName === 'invoice_items') {
          return mockItemsBuilder as never;
        }
        return {} as never;
      });

      const { useCreateInvoice } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });

      await expect(
        result.current.mutateAsync({
          invoice: {
            student_id: 'student-1',
            due_date: new Date().toISOString(),
            tenant_id: 'tenant-1',
            school_id: 'school-1',
          },
          items: [
            {
              description: 'Tuition',
              amount: 1000,
              quantity: 1,
            },
          ],
        })
      ).rejects.toThrow();

      // Verify invoice was deleted (rollback)
      expect(mockInvoiceDeleteBuilder.delete).toHaveBeenCalled();
      expect(mockDeleteEq2.eq).toHaveBeenCalledWith('id', 'invoice-1');
      expect(mockDeleteEq1.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    });
  });

  describe('Payment Recording with Invoice Update', () => {
    it('should record payment and update invoice in a transaction', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock user roles for authorization check
      const mockRolesBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return Promise.resolve({
            data: [{ role: 'finance', school_id: 'school-1' }],
            error: null,
          });
        }),
      };

      // Mock invoice fetch (first call - for paid_amount, total_amount, tenant_id)
      const mockInvoiceFetchBuilder1 = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'invoice-1', paid_amount: 0, total_amount: 1000, tenant_id: 'tenant-1' },
          error: null,
        }),
      };

      // Mock invoice update
      const mockInvoiceUpdateBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          };
        }),
      };

      // Mock invoice fetch (second call - for tenant_id for receipt)
      const mockInvoiceFetchBuilder2 = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { tenant_id: 'tenant-1' },
              error: null,
            }),
          };
        }),
      };

      // Mock payment operations for manual transaction with complete chaining
      let paymentCallCount = 0;
      const createPaymentMock = () => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockImplementation(() => {
          paymentCallCount++;
          if (paymentCallCount === 1) {
            // First call: idempotency check - no existing payment
            return Promise.resolve({ data: null, error: null });
          } else {
            // Later calls: return created payment
            return Promise.resolve({
              data: { id: 'payment-1', amount: 500, invoice_id: 'invoice-1', status: 'completed' },
              error: null,
            });
          }
        }),
        insert: vi.fn().mockReturnThis(),
        delete: vi.fn().mockReturnThis(),
      });

      const mockPaymentBuilder = createPaymentMock();

      // Mock profiles for audit logger
      const mockProfilesBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-1' },
          error: null,
        }),
      };

      // Mock audit_logs for audit logger
      const mockAuditLogsBuilder = {
        insert: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      };

      // Mock receipts table
      const mockReceiptsBuilder = {
        insert: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      };

      let callCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockImplementation(() => {
              return Promise.resolve({
                data: [{ role: 'finance', school_id: 'school-1' }],
                error: null,
              });
            }),
          } as never;
        }
        if (tableName === 'profiles') {
          return mockProfilesBuilder as never;
        }
        if (tableName === 'audit_logs') {
          return mockAuditLogsBuilder as never;
        }
        if (tableName === 'receipts') {
          return mockReceiptsBuilder as never;
        }
        if (tableName === 'invoices') {
          callCount++;
          if (callCount === 1) return mockInvoiceFetchBuilder1 as never;
          if (callCount === 2) return mockInvoiceUpdateBuilder as never;
          if (callCount === 3) return mockInvoiceFetchBuilder2 as never;
        }
        if (tableName === 'payments') {
          return mockPaymentBuilder as never;
        }
        return {} as never;
      });

      const { useRecordPayment } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await result.current.mutateAsync({
        invoice_id: 'invoice-1',
        amount: 500,
        method: 'mpesa',
        status: 'completed',
      });

      // Verify payment was recorded
      expect(mockPaymentBuilder.insert).toHaveBeenCalled();

      // Verify invoice was updated
      expect(mockInvoiceUpdateBuilder.update).toHaveBeenCalled();
    });

    it('should handle atomic payment recording failure', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock payment operations to simulate overpayment scenario
      let paymentCallCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockImplementation(() => {
              return Promise.resolve({
                data: [{ role: 'finance', school_id: 'school-1' }],
                error: null,
              });
            }),
          } as never;
        }
        if (tableName === 'payments') {
          paymentCallCount++;
          if (paymentCallCount === 1) {
            // First call: idempotency check
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              maybeSingle: vi.fn().mockResolvedValue({
                data: null, // No existing payment
                error: null,
              }),
            } as never;
          }
        }
        if (tableName === 'invoices') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: 'invoice-1',
                total_amount: 1000,
                amount_paid: 600, // Already 600 paid, remaining balance is 400
                tenant_id: 'tenant-1'
              },
              error: null,
            }),
          } as never;
        }
        return {} as never;
      });

      const { useRecordPayment } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await expect(
        result.current.mutateAsync({
          invoice_id: 'invoice-1',
          amount: 500, // Would exceed remaining balance (1000 - 600 = 400)
          method: 'mpesa',
          payment_reference: 'MPE123456',
        })
      ).rejects.toThrow(/Payment amount \(500\) would exceed remaining balance \(400\)/);

      // Verify invoice was checked for remaining balance
      expect(supabase.from).toHaveBeenCalledWith('invoices');
    });
  });
});

