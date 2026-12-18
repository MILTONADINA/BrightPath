import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  coursePerformance: vi.fn(),
}));

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: mocks.apiGet } }));
vi.mock('@/lib/api/analytics', () => ({
  fetchAdvancedAnalytics: vi.fn(),
  fetchCoursePerformanceData: mocks.coursePerformance,
}));
vi.mock('@/contexts/AuthContext', () => ({
  // Attendance patterns are gated on a school-wide leadership role
  // (useHasSchoolWideAttendanceRole, INV-TENANCY-020); grant it so the
  // dependency-rejection path under test is reached.
  useAuth: () => ({
    profile: { id: 'user-r101', tenant_id: 'tenant-r101' },
    hasRole: () => true,
  }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  useAdvancedAnalytics,
  useAttendancePatterns,
  useClassComparison,
  useClassPerformanceComparison,
  useCoursePerformance,
  useFeeCollectionAnalytics,
  usePerformanceTrends,
  useStudentEngagement,
  useReviewCues,
} from './useAdvancedAnalytics';

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const hookCases: Array<[string, () => unknown, 'api' | 'course']> = [
  ['attendance patterns', () => useAttendancePatterns(), 'api'],
  ['performance trends', () => usePerformanceTrends('student-r101'), 'api'],
  ['fee collection', () => useFeeCollectionAnalytics(), 'api'],
  ['class comparison', () => useClassComparison(), 'api'],
  ['review cues', () => useReviewCues(), 'api'],
  ['student engagement', () => useStudentEngagement(), 'api'],
  ['advanced overview', () => useAdvancedAnalytics(), 'api'],
  ['course performance', () => useCoursePerformance(), 'course'],
  [
    'class performance',
    () => useClassPerformanceComparison('year-r101'),
    'api',
  ],
];

describe('advanced analytics outage observability', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(hookCases)(
    '%s exposes a tagged dependency rejection instead of synthetic data',
    async (_name, useHook, source) => {
      const tagged = new Error(`analytics unavailable R101 ${_name}`);
      if (source === 'course')
        mocks.coursePerformance.mockRejectedValue(tagged);
      else mocks.apiGet.mockRejectedValue(tagged);

      const { result } = renderHook(useHook, { wrapper: makeWrapper() });
      await waitFor(() =>
        expect((result.current as { isError: boolean }).isError).toBe(true),
      );

      expect((result.current as { data?: unknown }).data).toBeUndefined();
      expect((result.current as { error: Error }).error.message).toBe(
        tagged.message,
      );
    },
  );

  it('preserves a genuine empty at-risk response as successful empty data', async () => {
    mocks.apiGet.mockResolvedValue({ data: [] });
    const { result } = renderHook(() => useReviewCues(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
    expect(result.current.data).toEqual([]);
    expect(mocks.apiGet).toHaveBeenCalledTimes(1);
    expect(mocks.apiGet.mock.calls[0][0]).toBe('/analytics/advanced/students-at-risk');
  });

  it('preserves genuine measured zero engagement metrics as successful data', async () => {
    const measuredZero = {
      attendance: {
        score: 0,
        change: 0,
        trend: 'stable',
        description: 'measured',
      },
      submissions: {
        score: 0,
        change: 0,
        trend: 'stable',
        description: 'measured',
      },
      participation: {
        score: 0,
        change: 0,
        trend: 'stable',
        description: 'measured',
      },
    };
    mocks.apiGet.mockResolvedValue({ data: measuredZero });
    const { result } = renderHook(() => useStudentEngagement(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
    expect(result.current.data).toEqual(measuredZero);
    expect(mocks.apiGet).toHaveBeenCalledTimes(1);
    expect(mocks.apiGet.mock.calls[0][0]).toBe('/analytics/advanced/student-engagement');
  });
});
