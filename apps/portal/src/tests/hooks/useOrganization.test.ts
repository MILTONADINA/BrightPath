import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockImplementation((url: string) => Promise.resolve({
      data: url === '/organization/onboarding-status' ? {
        items: [{ tenant_id: 't1', tenant_name: 'School A', created_at: '2026-01-01T00:00:00.000Z', completion_percent: 50, status: 'in_progress', last_activity_at: '2026-01-02T00:00:00.000Z', completed_steps: ['0'], total_steps: 11 }],
        total: 137,
        hasMore: true,
        nextCursor: 't1',
      } : {
        totalSchools: 3,
        totalStudents: 450,
        totalStaff: 55,
        activeSchools: 3,
        schools: [
          { id: 's1', name: 'School A', student_count: 150, staff_count: 18, status: 'active' },
          { id: 's2', name: 'School B', student_count: 200, staff_count: 22, status: 'active' },
        ],
      },
    })),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

import { useOrgMetrics, useTenantOnboardingStatus } from '@/hooks/useOrganization';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useOrgMetrics', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useOrgMetrics(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('is enabled when tenant_id is present', () => {
    const { result } = renderHook(() => useOrgMetrics(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });

  it('calls backendApi.get with /organization/metrics', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    renderHook(() => useOrgMetrics(), { wrapper });
    await vi.waitFor(() => {
      expect(backendApi.get).toHaveBeenCalledWith('/organization/metrics');
    });
  });

  it('starts in loading state', () => {
    const { result } = renderHook(() => useOrgMetrics(), { wrapper });
    expect(result.current.isLoading).toBe(true);
  });
});

describe('useOrgMetrics — data shape', () => {
  it('returns standard react-query properties', () => {
    const { result } = renderHook(() => useOrgMetrics(), { wrapper });
    expect(result.current).toHaveProperty('status');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
  });
});

describe('useTenantOnboardingStatus', () => {
  it('returns query result shape', () => {
    const { result } = renderHook(() => useTenantOnboardingStatus(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('is always enabled (no guard)', () => {
    const { result } = renderHook(() => useTenantOnboardingStatus(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });

  it('calls backendApi.get with /organization/onboarding-status', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    renderHook(() => useTenantOnboardingStatus(), { wrapper });
    await vi.waitFor(() => {
      expect(backendApi.get).toHaveBeenCalledWith('/organization/onboarding-status');
    });
  });

  it('returns the canonical cursor-page contract (INV-CONTRACT-004)', async () => {
    const { result } = renderHook(() => useTenantOnboardingStatus(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      total: 137,
      hasMore: true,
      nextCursor: 't1',
      items: [expect.objectContaining({ completed_steps: ['0'], total_steps: 11 })],
    });
  });
});
