import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { fetchDailyReportStatsMock } = vi.hoisted(() => ({
  fetchDailyReportStatsMock: vi.fn().mockResolvedValue({ completed: 0 }),
}));

vi.mock('@/lib/api/preprimary', () => ({
  fetchDailyReportStats: fetchDailyReportStatsMock,
  fetchEcdChildren: vi.fn(),
  fetchDevelopmentalMilestones: vi.fn(),
  fetchChildMilestoneProgress: vi.fn(),
  recordMilestoneProgress: vi.fn(),
  fetchECDAttendanceToday: vi.fn(),
  fetchECDSchedule: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { tenant_id: 't1' }, user: { id: 'u1' } }),
}));

import { useDailyReportStats } from '@/hooks/usePreprimary';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
};

describe('useDailyReportStats tenant-day readiness', () => {
  it('INV-TIME-001: does not query before the tenant calendar day is resolved', () => {
    fetchDailyReportStatsMock.mockClear();
    const { result } = renderHook(() => useDailyReportStats('t1', ''), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(fetchDailyReportStatsMock).not.toHaveBeenCalled();
  });
});
