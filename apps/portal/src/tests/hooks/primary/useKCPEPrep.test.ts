import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({
  fetchKCPEPrepModules: vi.fn().mockResolvedValue([]),
  fetchKCPEStudentProgress: vi.fn().mockResolvedValue([]),
  updateKCPEStudentProgress: vi.fn().mockResolvedValue({}),
  getKCPEStats: vi.fn().mockResolvedValue({}),
  fetchActiveStudents: vi.fn().mockResolvedValue([]),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useKCPEPrep } from '@/hooks/primary/useKCPEPrep';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useKCPEPrep', () => {
  it('returns result without args', () => {
    const { result } = renderHook(() => useKCPEPrep(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes students, modules, stats, updateProgressMutation', () => {
    const { result } = renderHook(() => useKCPEPrep('t1', 'Mathematics', 's1'), { wrapper });
    expect(result.current).toHaveProperty('students');
    expect(result.current).toHaveProperty('modules');
    expect(result.current).toHaveProperty('studentProgress');
    expect(result.current).toHaveProperty('stats');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('updateProgressMutation');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => useKCPEPrep(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });
});
