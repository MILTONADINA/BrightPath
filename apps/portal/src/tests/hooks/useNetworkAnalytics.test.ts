import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchNetworkAnalytics: vi.fn().mockResolvedValue({
    organization_id: 'org1',
    total_schools: 3,
    total_students: 500,
    total_staff: 60,
    avg_attendance_rate: 92.5,
    avg_gpa: 3.1,
    total_revenue: 150000,
    avg_collection_rate: 88,
    period_start: '2026-01-01',
    period_end: '2026-03-31',
  }),
  fetchUserOrganizations: vi.fn().mockResolvedValue([
    { id: 'org1', name: 'Test Network' },
  ]),
  fetchOrganizationTenants: vi.fn().mockResolvedValue([
    { id: 't1', name: 'School A' },
  ]),
  fetchPolicyTemplates: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

import {
  useNetworkAnalytics,
  useOrganizations,
  useOrganizationTenants,
  usePolicyTemplates,
} from '@/hooks/useNetworkAnalytics';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useNetworkAnalytics', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useNetworkAnalytics('org1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('is disabled when no organizationId provided', () => {
    const { result } = renderHook(() => useNetworkAnalytics(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when organizationId provided', () => {
    const { result } = renderHook(() => useNetworkAnalytics('org1'), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useOrganizations', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useOrganizations(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is enabled when user is authenticated', () => {
    const { result } = renderHook(() => useOrganizations(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useOrganizationTenants', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useOrganizationTenants('org1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when no organizationId', () => {
    const { result } = renderHook(() => useOrganizationTenants(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('usePolicyTemplates', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => usePolicyTemplates('org1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when no organizationId', () => {
    const { result } = renderHook(() => usePolicyTemplates(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
