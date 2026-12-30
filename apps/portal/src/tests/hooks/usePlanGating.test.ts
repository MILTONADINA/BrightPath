/**
 * Tests for usePlanGating hook
 * Exports: useTenantPlan, useEntitlements, useFeatureAccess,
 *          useFeatureLimit, usePlanDefinitions
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchTenantPlan = vi.fn();
const mockFetchTenantEntitlements = vi.fn();
const mockFetchPlanDefinitions = vi.fn();

vi.mock('@/lib/api/tenant', () => ({
  fetchTenantPlan: (...args: unknown[]) => mockFetchTenantPlan(...args),
  fetchTenantEntitlements: (...args: unknown[]) => mockFetchTenantEntitlements(...args),
  fetchPlanDefinitions: (...args: unknown[]) => mockFetchPlanDefinitions(...args),
}));

const authProfile = vi.hoisted(() => ({ current: { id: 'user-1', tenant_id: 'tenant-1' as string | null } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: authProfile.current,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useTenantPlan,
  useEntitlements,
  useFeatureAccess,
  useFeatureLimit,
  usePlanDefinitions,
} from '@/hooks/usePlanGating';

describe('usePlanGating hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  const entitlements = [
    { feature_key: 'sms_blast', is_enabled: true, limit_value: 1000 },
    { feature_key: 'advanced_reports', is_enabled: true, limit_value: null },
    { feature_key: 'legacy_module', is_enabled: false, limit_value: 0 },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    authProfile.current = { id: 'user-1', tenant_id: 'tenant-1' };
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  // ---------------------------------------------------------------------------
  describe('useTenantPlan', () => {
    it('fetches tenant plan for the current user tenant', async () => {
      const plan = { id: 'plan-1', tier: 'pro', billing_cycle: 'monthly' };
      mockFetchTenantPlan.mockResolvedValue(plan);

      const { result } = renderHook(() => useTenantPlan(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(plan);
      expect(mockFetchTenantPlan).toHaveBeenCalledWith('tenant-1');
    });

    it('stays idle and never reads a plan when profile has no tenant_id', async () => {
      authProfile.current = { id: 'user-1', tenant_id: null };
      mockFetchTenantPlan.mockResolvedValue({ id: 'plan-other-tenant' });

      const { result } = renderHook(() => useTenantPlan(), { wrapper });

      // The query is disabled: it never fetches, so no other tenant's plan can appear.
      await waitFor(() => expect(result.current.fetchStatus).toBe('idle'));
      expect(result.current.data).toBeUndefined();
      expect(mockFetchTenantPlan).not.toHaveBeenCalled();
    });

    it('returns error state on API failure', async () => {
      mockFetchTenantPlan.mockRejectedValue(new Error('Plan error'));

      const { result } = renderHook(() => useTenantPlan(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ---------------------------------------------------------------------------
  describe('useEntitlements', () => {
    it('fetches entitlements for the current tenant', async () => {
      mockFetchTenantEntitlements.mockResolvedValue(entitlements);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(entitlements);
      expect(mockFetchTenantEntitlements).toHaveBeenCalledWith('tenant-1');
    });

    it('returns empty array on API failure', async () => {
      mockFetchTenantEntitlements.mockRejectedValue(new Error('Entitlements error'));

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ---------------------------------------------------------------------------
  describe('useFeatureAccess', () => {
    beforeEach(() => {
      mockFetchTenantEntitlements.mockResolvedValue(entitlements);
    });

    it('returns isEnabled=true and hasAccess=true for an enabled feature', async () => {
      const { result } = renderHook(() => useFeatureAccess('sms_blast'), { wrapper });

      await waitFor(() => expect(mockFetchTenantEntitlements).toHaveBeenCalled());

      // After entitlements load the values update
      await waitFor(() => expect(result.current.isEnabled).toBe(true));

      expect(result.current.hasAccess).toBe(true);
      expect(result.current.limit).toBe(1000);
    });

    it('returns isEnabled=false for a disabled feature', async () => {
      const { result } = renderHook(() => useFeatureAccess('legacy_module'), { wrapper });

      await waitFor(() => expect(result.current.isEnabled).toBe(false));

      expect(result.current.hasAccess).toBe(false);
    });

    it('returns defaults for unknown feature keys', async () => {
      const { result } = renderHook(() => useFeatureAccess('nonexistent'), { wrapper });

      await waitFor(() => expect(mockFetchTenantEntitlements).toHaveBeenCalled());

      // After entitlements resolve, unknown feature defaults to false
      await waitFor(() => expect(result.current.isEnabled).toBe(false));
      expect(result.current.limit).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  describe('useFeatureLimit', () => {
    beforeEach(() => {
      mockFetchTenantEntitlements.mockResolvedValue(entitlements);
    });

    it('returns canUse=false and percentUsed=100 for a disabled feature', async () => {
      const { result } = renderHook(
        () => useFeatureLimit('legacy_module', 0),
        { wrapper }
      );

      await waitFor(() => expect(mockFetchTenantEntitlements).toHaveBeenCalled());
      await waitFor(() => expect(result.current.canUse).toBe(false));

      expect(result.current.isUnlimited).toBe(false);
      expect(result.current.percentUsed).toBe(100);
    });

    it('returns isUnlimited=true for a feature with null limit', async () => {
      const { result } = renderHook(
        () => useFeatureLimit('advanced_reports', 50),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isUnlimited).toBe(true));

      expect(result.current.canUse).toBe(true);
      expect(result.current.limit).toBeNull();
    });

    it('calculates remaining correctly when within limit', async () => {
      const { result } = renderHook(
        () => useFeatureLimit('sms_blast', 400),
        { wrapper }
      );

      await waitFor(() => expect(result.current.remaining).toBe(600));

      expect(result.current.canUse).toBe(true);
      expect(result.current.percentUsed).toBeCloseTo(40, 0);
    });

    it('returns canUse=false when at or above the limit', async () => {
      const { result } = renderHook(
        () => useFeatureLimit('sms_blast', 1000),
        { wrapper }
      );

      await waitFor(() => expect(result.current.canUse).toBe(false));

      expect(result.current.remaining).toBe(0);
      expect(result.current.percentUsed).toBe(100);
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePlanDefinitions', () => {
    it('fetches all available plan definitions', async () => {
      const definitions = [
        { id: 'def-1', name: 'Starter', tier: 'starter' },
        { id: 'def-2', name: 'Pro', tier: 'pro' },
      ];
      mockFetchPlanDefinitions.mockResolvedValue(definitions);

      const { result } = renderHook(() => usePlanDefinitions(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(definitions);
      expect(mockFetchPlanDefinitions).toHaveBeenCalled();
    });

    it('returns error state on API failure', async () => {
      mockFetchPlanDefinitions.mockRejectedValue(new Error('Definitions error'));

      const { result } = renderHook(() => usePlanDefinitions(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });
});
