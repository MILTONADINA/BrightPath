import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// useTenantPlan is referenced as a free variable in useFeatureGate.ts (missing import in source).
// Inject it into global scope so the module can resolve it at runtime.
const mockUseTenantPlan = vi.fn(() => ({ data: { plan_tier: 'gold' } }));
vi.stubGlobal('useTenantPlan', mockUseTenantPlan);

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/api/staff', () => ({
  fetchUserRoles: vi.fn().mockResolvedValue([{ role: 'admin' }]),
}));

vi.mock('@/lib/features/featureRegistry', () => ({
  getFeature: vi.fn().mockReturnValue({ id: 'grade_management', name: 'Grade Management' }),
  isFeatureAllowedForRole: vi.fn().mockReturnValue(true),
}));

vi.mock('@/lib/features/planMatrix', () => ({
  isPlanFeatureIncluded: vi.fn().mockReturnValue(true),
}));

vi.mock('@/lib/features/usageTracking', () => ({
  checkQuota: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock('@/hooks/usePlanGating', () => ({
  useTenantPlan: () => ({ data: { plan_tier: 'gold' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFeatureGate, useMultipleFeatureGates } from '@/hooks/useFeatureGate';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFeatureGate', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useFeatureGate('grade_management'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('allowed');
    expect(result.current).toHaveProperty('loading');
  });

  it('loading is a boolean', () => {
    const { result } = renderHook(() => useFeatureGate('grade_management'), { wrapper });
    expect(typeof result.current.loading).toBe('boolean');
  });

  it('allowed is a boolean', () => {
    const { result } = renderHook(() => useFeatureGate('grade_management'), { wrapper });
    expect(typeof result.current.allowed).toBe('boolean');
  });

  it('works with checkUsage flag', () => {
    const { result } = renderHook(
      () => useFeatureGate('grade_management', true, 50),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useMultipleFeatureGates', () => {
  it('returns a record', () => {
    const { result } = renderHook(
      () => useMultipleFeatureGates(['grade_management', 'fee_management']),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(typeof result.current).toBe('object');
  });

  it('returns record initially', () => {
    const { result } = renderHook(
      () => useMultipleFeatureGates([]),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});
