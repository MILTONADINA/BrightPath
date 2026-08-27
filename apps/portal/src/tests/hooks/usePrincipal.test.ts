import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/principal', () => ({
  fetchPendingApprovals: vi
    .fn()
    .mockResolvedValue({ assessments: 0, expenses: 0, leaveRequests: 0 }),
  fetchRecentCommunications: vi.fn().mockResolvedValue([]),
  fetchUpcomingEvents: vi.fn().mockResolvedValue([]),
  fetchSystemAlerts: vi.fn().mockResolvedValue([]),
  fetchOverdueFees: vi.fn().mockResolvedValue({ count: 0, total: '0.00', currency: null }),
}));

import {
  usePendingApprovals,
  useRecentCommunications,
  useUpcomingEvents,
  useSystemAlerts,
  useOverdueFees,
} from '@/hooks/usePrincipal';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePendingApprovals', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => usePendingApprovals('school-1'), {
      wrapper,
    });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when schoolId is undefined', () => {
    const { result } = renderHook(() => usePendingApprovals(undefined), {
      wrapper,
    });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when schoolId is provided', () => {
    const { result } = renderHook(() => usePendingApprovals('school-1'), {
      wrapper,
    });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useRecentCommunications', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useRecentCommunications('t1'), {
      wrapper,
    });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useRecentCommunications(undefined), {
      wrapper,
    });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useUpcomingEvents', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useUpcomingEvents('school-1'), {
      wrapper,
    });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when schoolId is undefined', () => {
    const { result } = renderHook(() => useUpcomingEvents(undefined), {
      wrapper,
    });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useSystemAlerts', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useSystemAlerts('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useSystemAlerts(undefined), {
      wrapper,
    });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useOverdueFees', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useOverdueFees('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useOverdueFees(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
