import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchStudentAnalytics: vi.fn().mockResolvedValue({ total: 0 }),
  fetchAcademicAnalytics: vi.fn().mockResolvedValue({ average: 0 }),
  fetchFinancialAnalytics: vi.fn().mockResolvedValue({ revenue: 0 }),
  fetchAttendanceAnalytics: vi.fn().mockResolvedValue({ rate: 0 }),
  fetchStaffAnalytics: vi.fn().mockResolvedValue({ count: 0 }),
  fetchStudentRankings: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

import {
  useStudentAnalytics,
  useAcademicAnalytics,
  useFinancialAnalytics,
  useAttendanceAnalytics,
  useStaffAnalytics,
  useAnalyticsOverview,
  useDashboardAnalytics,
  useStudentChartData,
  useGradeChartData,
  useRevenueChartData,
  useAttendanceChartData,
  useStudentRankings,
} from '@/hooks/useAnalytics';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAcademicAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAcademicAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useFinancialAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useFinancialAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useAttendanceAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAttendanceAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useStaffAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStaffAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useAnalyticsOverview', () => {
  it('returns combined overview object', () => {
    const { result } = renderHook(() => useAnalyticsOverview(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('studentData');
    expect(result.current).toHaveProperty('academicData');
    expect(result.current).toHaveProperty('financialData');
    expect(result.current).toHaveProperty('attendanceData');
    expect(result.current).toHaveProperty('staffData');
  });
});

describe('compatibility alias hooks', () => {
  it('useDashboardAnalytics is the same as useAnalyticsOverview', () => {
    expect(useDashboardAnalytics).toBe(useAnalyticsOverview);
  });

  it('useStudentChartData is the same as useStudentAnalytics', () => {
    expect(useStudentChartData).toBe(useStudentAnalytics);
  });

  it('useGradeChartData is the same as useAcademicAnalytics', () => {
    expect(useGradeChartData).toBe(useAcademicAnalytics);
  });

  it('useRevenueChartData is the same as useFinancialAnalytics', () => {
    expect(useRevenueChartData).toBe(useFinancialAnalytics);
  });

  it('useAttendanceChartData is the same as useAttendanceAnalytics', () => {
    expect(useAttendanceChartData).toBe(useAttendanceAnalytics);
  });
});

describe('useStudentRankings', () => {
  it('returns query result', () => {
    const { result } = renderHook(
      () => useStudentRankings('class1', 'math'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
