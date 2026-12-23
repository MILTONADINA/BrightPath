/**
 * Tests for useStripe hooks
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
const mockCreateStripePaymentIntent = vi.fn();
const mockGetInvoiceTenantId = vi.fn();
const mockCreatePendingPayment = vi.fn();
const mockGetPaymentById = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  createStripePaymentIntent: (...args: unknown[]) => mockCreateStripePaymentIntent(...args),
  getInvoiceTenantId: (...args: unknown[]) => mockGetInvoiceTenantId(...args),
  createPendingPayment: (...args: unknown[]) => mockCreatePendingPayment(...args),
  getPaymentById: (...args: unknown[]) => mockGetPaymentById(...args),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    payment: {
      mpesa: { pollInterval: 3000 },
    },
  }),
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: (err: unknown) => err instanceof Error ? err.message : String(err),
}));

const authState = vi.hoisted(() => ({
  profile: { id: 'user1', tenant_id: 'tenant1' } as { id: string; tenant_id: string | null },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: authState.profile,
    user: { id: 'user1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useInitiateStripePayment, useStripePaymentStatus } from '@/hooks/useStripe';
import { toast } from 'sonner';

describe('useStripe', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('useInitiateStripePayment', () => {
    it('returns the backend camelCase intent without creating a duplicate pending payment', async () => {
      mockCreateStripePaymentIntent.mockResolvedValue({
        clientSecret: 'cs_backend_123',
        paymentIntentId: 'pi_backend_123',
        publishableKey: 'pk_test_tenant',
      });
      mockGetInvoiceTenantId.mockResolvedValue('tenant1');
      mockCreatePendingPayment.mockResolvedValue('duplicate-payment-row');

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      let response: Awaited<ReturnType<typeof result.current.mutateAsync>>;
      await act(async () => {
        response = await result.current.mutateAsync({
          invoiceId: 'inv-1',
          amount: '50000.00',
        });
      });

      expect(response!).toMatchObject({
        success: true,
        clientSecret: 'cs_backend_123',
        paymentIntentId: 'pi_backend_123',
        publishableKey: 'pk_test_tenant',
      });
      expect(mockCreatePendingPayment).not.toHaveBeenCalled();
    });

    it('creates and returns a usable payment intent', async () => {
      mockCreateStripePaymentIntent.mockResolvedValue({
        paymentIntentId: 'pi_123',
        clientSecret: 'cs_123',
        publishableKey: 'pk_test_tenant',
      });

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      await act(async () => {
        const res = await result.current.mutateAsync({
          invoiceId: 'inv-1',
          amount: '50000.00',
        });
        expect(res.success).toBe(true);
        expect(res.clientSecret).toBe('cs_123');
        expect(res.paymentIntentId).toBe('pi_123');
        expect(res.publishableKey).toBe('pk_test_tenant');
      });

      // INV-MONEY-002: the amount reaches the API client as an exact decimal string.
      expect(mockCreateStripePaymentIntent).toHaveBeenCalledWith('inv-1', '50000.00');
      expect(mockGetInvoiceTenantId).not.toHaveBeenCalled();
      expect(mockCreatePendingPayment).not.toHaveBeenCalled();
    });

    it('throws error when profile is missing required fields', async () => {
      // The mutation refuses before any payment call when the profile has no tenant.
      authState.profile = { id: 'user1', tenant_id: null };
      try {
        const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

        await act(async () => {
          await expect(
            result.current.mutateAsync({ invoiceId: 'inv-1', amount: '50000.00' }),
          ).rejects.toThrow('Not authenticated');
        });
        expect(mockCreateStripePaymentIntent).not.toHaveBeenCalled();
      } finally {
        authState.profile = { id: 'user1', tenant_id: 'tenant1' };
      }
    });

    it('throws error when invoice not found', async () => {
      mockCreateStripePaymentIntent.mockRejectedValue(new Error('Invoice not found'));

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      await act(async () => {
        await expect(
          result.current.mutateAsync({ invoiceId: 'inv-bad', amount: '50000.00' }),
        ).rejects.toThrow('Invoice not found');
      });
      expect(mockCreateStripePaymentIntent).toHaveBeenCalledWith('inv-bad', '50000.00');
    });

    it('shows success toast on successful payment', async () => {
      mockCreateStripePaymentIntent.mockResolvedValue({
        paymentIntentId: 'pi_1',
        clientSecret: 'cs_1',
        publishableKey: 'pk_test_tenant',
      });

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ invoiceId: 'inv-1', amount: '10000.00' });
      });

      expect(toast.success).toHaveBeenCalledWith('Payment intent created. Please complete the payment.');
    });

    it('shows Stripe not configured error', async () => {
      mockCreateStripePaymentIntent.mockRejectedValue(new Error('STRIPE_NOT_CONFIGURED'));

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync({ invoiceId: 'inv-1', amount: '10000.00' });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Stripe is not configured. Please contact your school administrator.');
    });

    it('shows generic error toast on failure', async () => {
      mockCreateStripePaymentIntent.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync({ invoiceId: 'inv-1', amount: '10000.00' });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Network error');
    });

    it('rejects an unusable response without fabricating a transaction reference', async () => {
      mockCreateStripePaymentIntent.mockResolvedValue({});

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      await act(async () => {
        await expect(
          result.current.mutateAsync({ invoiceId: 'inv-1', amount: '5000.00' })
        ).rejects.toThrow('Stripe did not return a usable payment intent');
      });

      expect(mockCreatePendingPayment).not.toHaveBeenCalled();
    });

    it('returns the literal camelCase backend fields', async () => {
      mockCreateStripePaymentIntent.mockResolvedValue({
        paymentIntentId: 'pi_1',
        clientSecret: 'cs_1',
        publishableKey: 'pk_test_tenant',
      });

      const { result } = renderHook(() => useInitiateStripePayment(), { wrapper });

      let res: Awaited<ReturnType<typeof result.current.mutateAsync>>;
      await act(async () => {
        res = await result.current.mutateAsync({ invoiceId: 'inv-1', amount: '10000.00' });
      });

      expect(res!.clientSecret).toBe('cs_1');
      expect(res!.paymentIntentId).toBe('pi_1');
      expect(res!.publishableKey).toBe('pk_test_tenant');
    });
  });

  describe('useStripePaymentStatus', () => {
    it('returns null when paymentId is null', () => {
      const { result } = renderHook(() => useStripePaymentStatus(null), { wrapper });
      expect(result.current.data).toBeUndefined();
    });

    it('fetches payment status when paymentId is provided', async () => {
      mockGetPaymentById.mockResolvedValue({
        id: 'pay-1',
        status: 'completed',
        amount: 50000,
        transaction_ref: 'TXN-123',
      });

      const { result } = renderHook(() => useStripePaymentStatus('pay-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.data).toBeTruthy();
      });

      expect(result.current.data?.status).toBe('completed');
      expect(result.current.data?.amount).toBe(50000);
    });

    it('throws when payment not found', async () => {
      mockGetPaymentById.mockResolvedValue(null);

      const { result } = renderHook(() => useStripePaymentStatus('pay-missing'), { wrapper });

      await waitFor(() => {
        expect(result.current.error).toBeTruthy();
      });
    });
  });
});
