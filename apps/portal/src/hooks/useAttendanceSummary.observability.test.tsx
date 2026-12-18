import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiGet = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ schoolWide: true }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: apiGet } }));
vi.mock('@/contexts/AuthContext', () => ({
  // The summary query is gated on a school-wide leadership role
  // (useHasSchoolWideAttendanceRole, INV-TENANCY-020); grant it so the
  // outage path under test is reached.
  useAuth: () => ({
    profile: { id: 'user-r101', tenant_id: 'tenant-r101' },
    hasRole: () => auth.schoolWide,
  }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn() },
}));

import { useAttendanceSummary } from './useAttendanceSummary';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('attendance summary outage observability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.schoolWide = true;
  });

  it('exposes a tagged rejection instead of a successful zero summary', async () => {
    apiGet.mockRejectedValue(new Error('attendance API unavailable R101'));
    const { result } = renderHook(() => useAttendanceSummary(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error?.message).toBe(
      'attendance API unavailable R101',
    );
  });

  it('preserves a successful measured zero summary', async () => {
    const zero = {
      totalStudents: 0,
      overallAttendanceRate: 0,
      attendanceRateDelta: 0,
      absentToday: 0,
      lateArrivals: 0,
      lateArrivalsDelta: 0,
      chronicAbsence: 0,
      weeklyTrend: [],
    };
    apiGet.mockResolvedValue({ data: zero });
    const { result } = renderHook(() => useAttendanceSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiGet).toHaveBeenCalledTimes(1);
    expect(apiGet).toHaveBeenCalledWith('/analytics/attendance/summary');
    expect(result.current.isError).toBe(false);
    expect(result.current.data).toEqual(zero);
  });

  it('INV-TENANCY-020: a caller without a school-wide attendance role never issues the summary request', async () => {
    auth.schoolWide = false;
    apiGet.mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useAttendanceSummary(), { wrapper });

    // A disabled query stays pending and idle: no data, no error, no request.
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'));
    expect(result.current.status).toBe('pending');
    expect(result.current.data).toBeUndefined();
    expect(apiGet).not.toHaveBeenCalled();
  });
});
