import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.fn();
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));

let heldRoles: string[] = [];
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    hasRole: (role: string) => heldRoles.includes(role),
  }),
}));

import { useAttendanceSummary } from '@/hooks/useAttendanceSummary';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

// INV-TENANCY-020: the tenant attendance summary is a school-wide figure, so
// only school-leadership roles may issue GET /analytics/attendance/summary.
describe('useAttendanceSummary role gate', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({ data: { totalStudents: 1 } });
  });

  it.each([['hod'], ['teacher'], ['class_teacher'], ['finance']])(
    'issues no request for %s',
    async (role) => {
      heldRoles = [role];
      const { result } = renderHook(() => useAttendanceSummary(), { wrapper });
      await waitFor(() => expect(result.current.fetchStatus).toBe('idle'));
      expect(get).not.toHaveBeenCalled();
    },
  );

  it('issues the request for a principal', async () => {
    heldRoles = ['principal'];
    const { result } = renderHook(() => useAttendanceSummary(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('/analytics/attendance/summary');
  });
});
