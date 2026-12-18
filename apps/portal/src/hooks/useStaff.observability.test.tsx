import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getStaffStatistics = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/staff', () => ({ getStaffStatistics }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { school_id: 'school-r121' } }),
}));

import { useStaffStats } from './useStaff';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useStaffStats truthfulness', () => {
  beforeEach(() => vi.clearAllMocks());

  it('maps only figures the backend measures, without invented admin/support fields', async () => {
    getStaffStatistics.mockResolvedValue({ total: 12, teaching: 7, nonTeaching: 5 });
    const { result } = renderHook(() => useStaffStats(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // INV-TENANCY-003: the read is scoped to the signed-in profile's school.
    expect(getStaffStatistics).toHaveBeenCalledTimes(1);
    expect(getStaffStatistics).toHaveBeenCalledWith('school-r121');
    expect(result.current.data).toEqual({ totalStaff: 12, teachers: 7, nonTeaching: 5 });
    expect(result.current.data).not.toHaveProperty('support');
    expect(result.current.data).not.toHaveProperty('admin');
  });

  // INV-TRUTH-001: the prior catch resolved this request to three/four zeros.
  it('exposes a failed read as an error with no data', async () => {
    getStaffStatistics.mockRejectedValue(new Error('staff stats unavailable'));
    const { result } = renderHook(() => useStaffStats(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'staff stats unavailable' }));
  });
});
