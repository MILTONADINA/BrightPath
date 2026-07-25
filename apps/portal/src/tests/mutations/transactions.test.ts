/**
 * Tests for database transaction handling in mutations
 * Ensures atomicity and rollback on failures
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import * as financialApi from '@/lib/api/financial';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
  checkPermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
  logPaymentProcessing: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/financial', () => ({
  createInvoiceFromHook: vi.fn(),
  recordPaymentFromHook: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getUser: vi.fn(),
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: 'mock-token' } },
        error: null,
      }),
    },
  },
}));

describe('Database Transaction Tests (via API)', () => {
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
    it('should call API to create invoice and items', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
        full_name: 'Finance Officer',
        email: 'finance@test.com',
        phone: '1234567890',
        avatar_url: null,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock API success
      vi.mocked(financialApi.createInvoiceFromHook).mockResolvedValue({
        invoice: { id: 'invoice-1', total_amount: 1000 },
        items: [{ id: 'item-1', amount: 1000 }]
      } as Awaited<ReturnType<typeof financialApi.createInvoiceFromHook>>);

      const { useCreateInvoice } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });

      await result.current.mutateAsync({
        invoice: {
          student_id: 'student-1',
          due_date: new Date().toISOString(),
          tenant_id: 'tenant-1',
          school_id: 'school-1',
          academic_year_id: 'ay-1',
        },
        items: [
          {
            description: 'Tuition',
            amount: 1000,
            quantity: 1,
            unit_price: 1000,
          },
        ],
      });

      // Verify API was called
      expect(financialApi.createInvoiceFromHook).toHaveBeenCalledWith(
        expect.objectContaining({
            invoice: expect.objectContaining({ student_id: 'student-1' })
        }),
        'user-1'
      );
    });

    it('should handle API failure gracefully', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
        full_name: 'Finance Officer',
        email: 'finance@test.com',
        phone: '1234567890',
        avatar_url: null,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1', 
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock API failure
      vi.mocked(financialApi.createInvoiceFromHook).mockRejectedValue(new Error('API Error'));

      const { useCreateInvoice } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });

      await expect(
        result.current.mutateAsync({
          invoice: {
            student_id: 'student-1',
            due_date: new Date().toISOString(),
            tenant_id: 'tenant-1',
            school_id: 'school-1',
            academic_year_id: 'ay-1',
          },
          items: [{ description: 'Tuition', amount: 1000, quantity: 1, unit_price: 1000 }],
        })
      ).rejects.toThrow('API Error');
    });
  });

  describe('Payment Recording', () => {
    it('should call API to record payment', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
        full_name: 'Finance Officer',
        email: 'finance@test.com',
        phone: '1234567890',
        avatar_url: null,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        loading: false,
        signOut: vi.fn(),
      });

      // Mock API success
      vi.mocked(financialApi.recordPaymentFromHook).mockResolvedValue({
        id: 'payment-1',
        amount: 500
      } as Awaited<ReturnType<typeof financialApi.recordPaymentFromHook>>);

      const { useRecordPayment } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await result.current.mutateAsync({
        invoice_id: 'invoice-1',
        amount: 500,
        method: 'mpesa',
        status: 'completed',
        payment_reference: 'REF123',
      });

      // Verify API was called
      // Single-arg: recordPaymentFromHook(input). The tenant and actor are
      // derived from the JWT server-side; the old tenant/user arguments were
      // accepted and silently discarded.
      expect(financialApi.recordPaymentFromHook).toHaveBeenCalledWith(
        expect.objectContaining({
            invoice_id: 'invoice-1',
            amount: 500
        }),
      );
    });
  });
});

