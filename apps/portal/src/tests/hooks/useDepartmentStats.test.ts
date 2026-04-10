import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/staff', () => ({
  fetchDepartmentStats: vi.fn().mockResolvedValue({
    departmentId: 'dept1',
    totalStaff: 12,
    totalSubjects: 5,
    hodName: 'Dr. Smith',
  }),
}));

import { useDepartmentStats } from '@/hooks/useDepartmentStats';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDepartmentStats', () => {
  it('returns defined result with departmentId', () => {
    const { result } = renderHook(() => useDepartmentStats('dept1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDepartmentStats('dept1'), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('resolves stats data', async () => {
    const { result } = renderHook(() => useDepartmentStats('dept1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  it('returns undefined data when no departmentId', async () => {
    const { result } = renderHook(() => useDepartmentStats(undefined), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeUndefined();
  });

  it('is disabled when departmentId is undefined', () => {
    const { result } = renderHook(() => useDepartmentStats(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
