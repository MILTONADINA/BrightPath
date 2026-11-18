import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEntitlements } from '@/hooks/useEntitlements';
import * as AuthContext from '@/contexts/AuthContext';
import { makeAuthContext } from './authContextMock';
import * as EntitlementsService from '@/lib/entitlements/entitlementsService';
import * as PlanService from '@/lib/entitlements/planService';
import type { TenantSubscription } from '@/lib/entitlements/planService';

function makeSubscription(
  overrides: Partial<TenantSubscription> & Pick<TenantSubscription, 'status'>,
): TenantSubscription {
  return {
    id: 'sub1',
    tenant_id: 'tenant1',
    plan_id: 'plan1',
    trial_ends_at: null,
    current_period_start: null,
    current_period_end: null,
    cancel_at_period_end: false,
    cancelled_at: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/entitlements/entitlementsService');
vi.mock('@/lib/entitlements/planService');

describe('useEntitlements Hook', () => {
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

  describe('Entitlements Loading', () => {
    it('should load tenant subscription and entitlements', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(PlanService, 'getTenantSubscription').mockResolvedValue(makeSubscription({
        id: 'sub1',
        tenant_id: 'tenant1',
        plan_id: 'plan1',
        status: 'active',
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      }));

      vi.spyOn(EntitlementsService, 'getTenantEntitlements').mockResolvedValue([
        { feature_key: 'student_management', is_enabled: true, limit_value: 200 },
        { feature_key: 'analytics', is_enabled: true, limit_value: null },
      ]);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      await waitFor(() => {
        expect(result.current.subscription).toBeDefined();
        expect(result.current.entitlements).toHaveLength(2);
      });

      expect(result.current.subscription?.status).toBe('active');
      expect(result.current.entitlements[0].feature_key).toBe('student_management');
    });

    it('should return empty entitlements for user without tenant', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: null,
        roles: [],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      await waitFor(() => {
        expect(result.current.entitlements).toEqual([]);
      });
    });
  });

  describe('Feature Access Checks', () => {
    it('should check feature access correctly', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(EntitlementsService, 'hasFeatureAccess').mockResolvedValue(true);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      const hasAccess = await result.current.hasFeature('student_management');
      expect(hasAccess).toBe(true);
      expect(EntitlementsService.hasFeatureAccess).toHaveBeenCalledWith('tenant1', 'student_management');
    });

    it('should deny access when tenant lacks entitlement', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(EntitlementsService, 'hasFeatureAccess').mockResolvedValue(false);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      const hasAccess = await result.current.hasFeature('advanced_analytics');
      expect(hasAccess).toBe(false);
    });
  });

  describe('Quota Limits', () => {
    it('should return feature limit', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(EntitlementsService, 'getFeatureLimit').mockResolvedValue(200);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      const limit = await result.current.getLimit('student_management');
      expect(limit).toBe(200);
    });

    it('should return null for unlimited features', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(EntitlementsService, 'getFeatureLimit').mockResolvedValue(null);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      const limit = await result.current.getLimit('analytics');
      expect(limit).toBeNull();
    });
  });

  describe('Plan Enforcement', () => {
    it('should enforce trial plan limits', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(PlanService, 'getTenantSubscription').mockResolvedValue(makeSubscription({
        id: 'sub1',
        tenant_id: 'tenant1',
        plan_id: 'plan1',
        status: 'trial',
        trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      }));

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      await waitFor(() => {
        expect(result.current.subscription?.status).toBe('trial');
      });
    });

    it('should block access when subscription is lapsed', async () => {
      vi.spyOn(AuthContext, 'useAuth').mockReturnValue(makeAuthContext({
        user: { id: 'user1' },
        profile: { tenant_id: 'tenant1', school_id: 'school1' },
        roles: [{ role: 'admin' }],
        isLoading: false,
        hasRole: vi.fn(),
        hasAnyRole: vi.fn(),
        hasPermission: vi.fn(),
        signUp: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        session: null,
      }));

      vi.spyOn(PlanService, 'getTenantSubscription').mockResolvedValue(makeSubscription({
        id: 'sub1',
        tenant_id: 'tenant1',
        plan_id: 'plan1',
        status: 'lapsed',
        current_period_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        current_period_end: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      }));

      vi.spyOn(EntitlementsService, 'hasFeatureAccess').mockResolvedValue(false);

      const { result } = renderHook(() => useEntitlements(), { wrapper });

      await waitFor(() => {
        expect(result.current.subscription?.status).toBe('lapsed');
      });

      const hasAccess = await result.current.hasFeature('student_management');
      expect(hasAccess).toBe(false);
    });
  });
});

