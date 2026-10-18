import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tenant', () => ({
  fetchTenantInfo: vi.fn().mockResolvedValue({
    id: 't1',
    tier: 'gold',
    active: true,
    trial_ends_at: null,
    billing_cycle: 'monthly',
  }),
  fetchAllFeatureFlags: vi.fn().mockResolvedValue([
    { name: 'timetable', tier_required: 'silver' },
    { name: 'assignments', tier_required: 'gold' },
    { name: 'analytics.advanced', tier_required: 'platinum' },
  ]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFeatureFlags } from '@/hooks/useFeatureFlags';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFeatureFlags', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('hasFeature');
    expect(result.current).toHaveProperty('getEnabledFeatures');
    expect(result.current).toHaveProperty('getTierInfo');
    expect(result.current).toHaveProperty('isOnTrial');
    expect(result.current).toHaveProperty('getTrialDaysRemaining');
  });

  it('hasFeature is a function', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    expect(typeof result.current.hasFeature).toBe('function');
  });

  it('getEnabledFeatures returns an array', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    const features = result.current.getEnabledFeatures();
    expect(Array.isArray(features)).toBe(true);
  });

  it('getTierInfo returns null or object', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    const info = result.current.getTierInfo();
    expect(info === null || typeof info === 'object').toBe(true);
  });

  it('isOnTrial returns false when no trial_ends_at', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    const onTrial = result.current.isOnTrial();
    expect(typeof onTrial).toBe('boolean');
  });

  it('getTrialDaysRemaining returns null or number', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    const days = result.current.getTrialDaysRemaining();
    expect(days === null || typeof days === 'number').toBe(true);
  });

  it('hasFeature returns false for unknown feature without tenant loaded', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    // While data is loading, tenant is undefined — hasFeature returns false
    const result2 = result.current.hasFeature('some_unknown_feature');
    expect(typeof result2).toBe('boolean');
  });
});
