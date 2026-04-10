import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchSubscriptionPlans: vi.fn().mockResolvedValue([]),
  createSubscriptionPlan: vi.fn().mockResolvedValue({ id: 'plan1' }),
  updateSubscriptionPlan: vi.fn().mockResolvedValue({ id: 'plan1' }),
  deleteSubscriptionPlan: vi.fn().mockResolvedValue(undefined),
  fetchOrganizationInstitutions: vi.fn().mockResolvedValue([]),
  assignInstitutionToOrg: vi.fn().mockResolvedValue({ id: 'oi1' }),
  removeInstitutionFromOrg: vi.fn().mockResolvedValue(undefined),
  fetchSubscriptionAddons: vi.fn().mockResolvedValue([]),
  createSubscriptionAddon: vi.fn().mockResolvedValue({ id: 'addon1' }),
  fetchAvailableTenantsForOrg: vi.fn().mockResolvedValue([]),
  fetchUserOrganization: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import {
  useSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
  useOrganizationInstitutions,
  useAssignInstitutionToOrg,
  useRemoveInstitutionFromOrg,
  useSubscriptionAddons,
  useCreateAddon,
  useAvailableTenants,
  useUserOrganization,
} from '@/hooks/useSubscriptionManagement';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSubscriptionPlans', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useSubscriptionPlans(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateSubscriptionPlan', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateSubscriptionPlan(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateSubscriptionPlan', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateSubscriptionPlan(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteSubscriptionPlan', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteSubscriptionPlan(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useOrganizationInstitutions', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useOrganizationInstitutions('org1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when organizationId is undefined', () => {
    const { result } = renderHook(() => useOrganizationInstitutions(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useAssignInstitutionToOrg', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useAssignInstitutionToOrg(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useRemoveInstitutionFromOrg', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useRemoveInstitutionFromOrg(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useSubscriptionAddons', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useSubscriptionAddons(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateAddon', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAddon(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAvailableTenants', () => {
  it('returns query result when organizationId provided', () => {
    const { result } = renderHook(() => useAvailableTenants('org1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when organizationId is undefined', () => {
    const { result } = renderHook(() => useAvailableTenants(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useUserOrganization', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useUserOrganization(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
