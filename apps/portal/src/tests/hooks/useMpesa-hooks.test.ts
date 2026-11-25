/**
 * Tests for useMpesa hooks — actual hook rendering tests
 *
 * Tests M-Pesa payment initiation, payment status polling, and invoice payments.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
vi.mock('@/lib/api/financial', () => ({
  initiateMpesaPayment: vi.fn(),
  getPaymentById: vi.fn(),
  getPaymentsByInvoice: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user1' },
    profile: { id: 'profile1', tenant_id: 'tenant1' },
    roles: [{ role: 'school_admin' }],
    isLoading: false,
    hasRole: vi.fn(),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 5),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    // The hook chain also loads the shared backend client, which reads
    // config.api.timeout at module init (lib/api/backend-api-client.ts).
    api: { timeout: 30000 },
    payment: {
      mpesa: {
        pollInterval: 3000,
      },
    },
  }),
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: (err: unknown) => err instanceof Error ? err.message : 'Unknown error',
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import * as financialApi from '@/lib/api/financial';
import { toast } from 'sonner';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const mockedAudit = logAuditEvent as ReturnType<typeof vi.fn>;

import {
  useInitiateMpesaPayment,
  usePaymentStatus,
  useInvoicePayments,
} from '@/hooks/useMpesa';

const mockedInitiate = financialApi.initiateMpesaPayment as ReturnType<typeof vi.fn>;
const mockedGetPayment = financialApi.getPaymentById as ReturnType<typeof vi.fn>;
const mockedGetByInvoice = financialApi.getPaymentsByInvoice as ReturnType<typeof vi.fn>;

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useMpesa hooks (actual hook tests)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useInitiateMpesaPayment', () => {
    it('calls the API with a single MpesaPaymentInput object (not positional args)', async () => {
      const paymentResult = { paymentId: 'pay1', checkoutRequestId: 'ws_co_1', status: 'initiated' };
      mockedInitiate.mockResolvedValueOnce(paymentResult);

      const { result } = renderHook(() => useInitiateMpesaPayment(), { wrapper: createWrapper() });

      await act(async () => {
        await result.current.mutateAsync({
          invoiceId: 'inv1',
          phoneNumber: '+254712345678',
          amount: 5000,
        });
      });

      // Root-cause: API takes a single object param, not 3 positional args.
      expect(mockedInitiate).toHaveBeenCalledWith({
        invoiceId: 'inv1',
        phoneNumber: '+254712345678',
        amount: 5000,
      });
      expect(mockedInitiate).toHaveBeenCalledTimes(1);
      // Audit entityId must read result.paymentId (camelCase), not the non-existent payment_id.
      expect(mockedAudit).toHaveBeenCalledWith(
        expect.objectContaining({ entityType: 'payment', entityId: 'pay1' }),
      );
    });

    it('shows success toast when status is initiated', async () => {
      const paymentResult = { paymentId: 'pay1', checkoutRequestId: 'ws_co_1', status: 'initiated' };
      mockedInitiate.mockResolvedValueOnce(paymentResult);

      const { result } = renderHook(() => useInitiateMpesaPayment(), { wrapper: createWrapper() });

      await act(async () => {
        await result.current.mutateAsync({
          invoiceId: 'inv1',
          phoneNumber: '+254712345678',
          amount: 5000,
        });
      });

      expect(toast.success).toHaveBeenCalledWith('M-Pesa prompt sent! Please check your phone.');
    });

    it('shows success toast when status is pending', async () => {
      const paymentResult = { paymentId: 'pay1', checkoutRequestId: 'ws_co_1', status: 'pending' };
      mockedInitiate.mockResolvedValueOnce(paymentResult);

      const { result } = renderHook(() => useInitiateMpesaPayment(), { wrapper: createWrapper() });

      await act(async () => {
        await result.current.mutateAsync({
          invoiceId: 'inv1',
          phoneNumber: '+254712345678',
          amount: 5000,
        });
      });

      expect(toast.success).toHaveBeenCalledWith('M-Pesa prompt sent! Please check your phone.');
    });

    it('shows error toast when status is failed', async () => {
      const paymentResult = { paymentId: 'pay1', checkoutRequestId: 'ws_co_1', status: 'failed' };
      mockedInitiate.mockResolvedValueOnce(paymentResult);

      const { result } = renderHook(() => useInitiateMpesaPayment(), { wrapper: createWrapper() });

      await act(async () => {
        await result.current.mutateAsync({
          invoiceId: 'inv1',
          phoneNumber: '+254712345678',
          amount: 5000,
        });
      });

      expect(toast.error).toHaveBeenCalledWith('M-Pesa request failed.');
    });

    it('shows error toast on API failure', async () => {
      mockedInitiate.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useInitiateMpesaPayment(), { wrapper: createWrapper() });

      await act(async () => {
        try {
          await result.current.mutateAsync({
            invoiceId: 'inv1',
            phoneNumber: '+254712345678',
            amount: 5000,
          });
        } catch {
          // Expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Network error');
    });
  });

  describe('usePaymentStatus', () => {
    it('fetches payment status when paymentId is provided', async () => {
      const payment = { id: 'pay1', status: 'completed', amount: 5000 };
      mockedGetPayment.mockResolvedValueOnce(payment);

      const { result } = renderHook(
        () => usePaymentStatus('pay1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(payment);
      expect(mockedGetPayment).toHaveBeenCalledWith('pay1');
    });

    it('is disabled when paymentId is null', () => {
      const { result } = renderHook(
        () => usePaymentStatus(null),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('throws when payment not found', async () => {
      mockedGetPayment.mockResolvedValueOnce(null);

      const { result } = renderHook(
        () => usePaymentStatus('pay-not-found'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toBe('Payment not found');
    });
  });

  describe('useInvoicePayments', () => {
    it('fetches payments for an invoice', async () => {
      const payments = [
        { id: 'pay1', amount: 3000, status: 'completed' },
        { id: 'pay2', amount: 2000, status: 'pending' },
      ];
      mockedGetByInvoice.mockResolvedValueOnce(payments);

      const { result } = renderHook(
        () => useInvoicePayments('inv1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(payments);
      expect(mockedGetByInvoice).toHaveBeenCalledWith('inv1');
    });

    it('is disabled when invoiceId is undefined', () => {
      const { result } = renderHook(
        () => useInvoicePayments(undefined),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('returns empty array for undefined invoiceId query', async () => {
      const { result } = renderHook(
        () => useInvoicePayments(undefined),
        { wrapper: createWrapper() }
      );
      // Should not fetch
      expect(mockedGetByInvoice).not.toHaveBeenCalled();
      expect(result.current.data).toBeUndefined();
    });
  });
});
