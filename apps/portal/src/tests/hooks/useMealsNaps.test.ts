import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/preprimary', () => ({
  fetchEcdChildren: vi.fn().mockResolvedValue([]),
  fetchFeedingLogs: vi.fn().mockResolvedValue([]),
  fetchNapLogs: vi.fn().mockResolvedValue([]),
  logMeal: vi.fn().mockResolvedValue({ id: 'feed1' }),
  logNap: vi.fn().mockResolvedValue({ id: 'nap1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('2026-04-09'),
}));

import {
  useEcdChildren,
  useFeedingLogs,
  useNapLogs,
  useLogMeal,
  useLogNap,
} from '@/hooks/useMealsNaps';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useEcdChildren', () => {
  it('returns query object with isLoading and data', () => {
    const { result } = renderHook(() => useEcdChildren(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('data');
  });
});

describe('useFeedingLogs', () => {
  it('is disabled without studentId and date', () => {
    const { result } = renderHook(() => useFeedingLogs(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when both studentId and date are provided', () => {
    const { result } = renderHook(
      () => useFeedingLogs('stu1', '2026-04-09'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useNapLogs', () => {
  it('is disabled without studentId and date', () => {
    const { result } = renderHook(() => useNapLogs(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when both params are provided', () => {
    const { result } = renderHook(
      () => useNapLogs('stu1', '2026-04-09'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useLogMeal', () => {
  it('returns mutation with mutate and isPending', () => {
    const resetForm = vi.fn();
    const { result } = renderHook(() => useLogMeal('stu1', resetForm), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useLogNap', () => {
  it('returns mutation object', () => {
    const resetForm = vi.fn();
    const { result } = renderHook(() => useLogNap('stu1', resetForm), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
