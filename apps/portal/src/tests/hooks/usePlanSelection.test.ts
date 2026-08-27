/**
 * Tests for usePlanSelection hook
 * Exports: usePlanDefinitions, useUpgradePlan
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPlanDefinitions = vi.fn();
const mockUpgradeTenantPlan = vi.fn();
const mockNavigate = vi.fn();
const mockCreateStripePaymentIntent = vi.fn();
const mockGetPlatformStripeSettings = vi.fn();

vi.mock('@/lib/api/plans', () => ({
  fetchPlanDefinitions: (...args: unknown[]) => mockFetchPlanDefinitions(...args),
  upgradeTenantPlan: (...args: unknown[]) => mockUpgradeTenantPlan(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  createStripePaymentIntent: (...args: unknown[]) =>
    mockCreateStripePaymentIntent(...args),
}));

vi.mock('@/lib/api/payments', () => ({
  getPlatformStripeSettings: (...args: unknown[]) =>
    mockGetPlatformStripeSettings(...args),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlanDefinitions, useUpgradePlan } from '@/hooks/usePlanSelection';
import { toast } from 'sonner';

describe('usePlanSelection hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetPlatformStripeSettings.mockResolvedValue({
      enabled: true,
      publishable_key: 'pk_test_brightpath',
    });
    mockCreateStripePaymentIntent.mockResolvedValue({
      success: true,
      payment_intent_id: 'pi_checkout',
      client_secret: 'secret_checkout',
    });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePlanDefinitions', () => {
    it('fetches plan definitions from the API', async () => {
      const definitions = [
        { id: 'def-1', name: 'Starter', tier: 'starter', monthly_price: '99.00' },
        { id: 'def-2', name: 'Pro', tier: 'pro', monthly_price: '299.00' },
        { id: 'def-3', name: 'Enterprise', tier: 'enterprise', monthly_price: '999.00' },
      ];
      mockFetchPlanDefinitions.mockResolvedValue(definitions);

      const { result } = renderHook(() => usePlanDefinitions(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(definitions);
      expect(mockFetchPlanDefinitions).toHaveBeenCalled();
    });

    it('returns error state when fetch fails', async () => {
      mockFetchPlanDefinitions.mockRejectedValue(new Error('Plans unavailable'));

      const { result } = renderHook(() => usePlanDefinitions(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
    });

    it('is in loading state initially', () => {
      mockFetchPlanDefinitions.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() => usePlanDefinitions(), { wrapper });

      expect(result.current.isLoading).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  describe('useUpgradePlan', () => {
    // R11-12: the mutation now carries the plan_catalog UUID (planId) and the
    // API takes (planId, billingCycle) — the tenant is derived from the JWT.
    it('calls upgradeTenantPlan with the plan UUID and billing cycle', async () => {
      const newPlan = { id: 'plan-new', tier: 'pro' };
      mockUpgradeTenantPlan.mockResolvedValue({
        kind: 'changed',
        subscription: newPlan,
      });

      const { result } = renderHook(
        () => useUpgradePlan('plan-current'),
        { wrapper }
      );

      await act(async () => {
        result.current.mutate({ planId: 'plan-pro-uuid', planTier: 'pro', billingCycle: 'monthly' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockUpgradeTenantPlan).toHaveBeenCalledWith('plan-pro-uuid', 'monthly');
    });

    it('shows success toast and navigates to "/" on success', async () => {
      mockUpgradeTenantPlan.mockResolvedValue({
        kind: 'changed',
        subscription: { id: 'plan-new' },
      });

      const { result } = renderHook(() => useUpgradePlan('plan-current'), { wrapper });

      await act(async () => {
        result.current.mutate({ planId: 'plan-ent-uuid', planTier: 'enterprise', billingCycle: 'yearly' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(toast.success).toHaveBeenCalledWith('Plan updated successfully');
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });

    it('shows error toast when upgrade fails', async () => {
      mockUpgradeTenantPlan.mockRejectedValue(new Error('Payment declined'));

      const { result } = renderHook(() => useUpgradePlan('plan-current'), { wrapper });

      await act(async () => {
        result.current.mutate({ planId: 'plan-pro-uuid', planTier: 'pro', billingCycle: 'monthly' });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Payment declined')
      );
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('logs an audit event after a successful upgrade', async () => {
      mockUpgradeTenantPlan.mockResolvedValue({
        kind: 'changed',
        subscription: { id: 'plan-new' },
      });
      const { logAuditEvent } = await import('@/lib/audit/auditLogger');

      const { result } = renderHook(() => useUpgradePlan('plan-current'), { wrapper });

      await act(async () => {
        result.current.mutate({ planId: 'plan-pro-uuid', planTier: 'pro', billingCycle: 'yearly' });
      });

      await waitFor(() => expect(logAuditEvent).toHaveBeenCalled());

      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'plan.upgraded',
          entityType: 'tenant_plan',
          details: expect.objectContaining({ planTier: 'pro', billingCycle: 'yearly' }),
        })
      );
    });

    it('works without a currentPlanId (first-time selection)', async () => {
      mockUpgradeTenantPlan.mockResolvedValue({
        kind: 'changed',
        subscription: { id: 'plan-new' },
      });

      const { result } = renderHook(
        () => useUpgradePlan(undefined),
        { wrapper }
      );

      await act(async () => {
        result.current.mutate({ planId: 'plan-starter-uuid', planTier: 'starter', billingCycle: 'monthly' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockUpgradeTenantPlan).toHaveBeenCalledWith('plan-starter-uuid', 'monthly');
    });

    it('invalidates tenant-plan and entitlements queries on success', async () => {
      mockUpgradeTenantPlan.mockResolvedValue({
        kind: 'changed',
        subscription: { id: 'plan-new' },
      });
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useUpgradePlan('plan-old'), { wrapper });

      await act(async () => {
        result.current.mutate({ planId: 'plan-pro-uuid', planTier: 'pro', billingCycle: 'monthly' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['tenant-plan'] })
      );
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['entitlements'] })
      );
    });

    it('turns a paid upgrade quote into provider checkout without claiming activation', async () => {
      mockUpgradeTenantPlan.mockResolvedValue({
        kind: 'checkout',
        invoice_id: 'invoice-checkout-1',
        amount: '125.00',
        currency: 'KES',
      });
      const { logAuditEvent } = await import('@/lib/audit/auditLogger');

      const { result } = renderHook(() => useUpgradePlan('plan-free'), {
        wrapper,
      });
      await act(async () => {
        result.current.mutate({
          planId: 'plan-paid',
          planTier: 'professional',
          billingCycle: 'monthly',
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockCreateStripePaymentIntent).toHaveBeenCalledWith({
        invoice_id: 'invoice-checkout-1',
      });
      expect(result.current.data).toMatchObject({
        kind: 'checkout',
        client_secret: 'secret_checkout',
        publishable_key: 'pk_test_brightpath',
      });
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'plan.checkout_started',
          entityType: 'subscription_invoice',
          entityId: 'invoice-checkout-1',
        }),
      );
      expect(toast.info).toHaveBeenCalledWith(
        'Complete payment to activate this plan',
      );
      expect(toast.success).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });
});
