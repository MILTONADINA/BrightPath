import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { tenantTodayMock } = vi.hoisted(() => ({
  tenantTodayMock: vi.fn(() => '2026-08-21'),
}));

vi.mock('@/lib/api/preprimary', () => ({
  fetchEcdChildren: vi.fn().mockResolvedValue([]),
  fetchTodaysReports: vi.fn().mockResolvedValue([]),
  fetchChildReport: vi.fn().mockResolvedValue(null),
  saveDailyActivityReport: vi.fn().mockResolvedValue({ id: 'report-1' }),
  sendDailyReportToParent: vi.fn().mockResolvedValue({ success: true }),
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

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('2026-04-09'),
}));

import {
  useEcdChildrenForReports,
  useDailyReportDay,
  useTodaysReports,
  useChildReport,
  useSaveDailyReport,
  useSendReportToParent,
} from '@/hooks/useDailyReports';
import {
  fetchTodaysReports,
  fetchChildReport,
  saveDailyActivityReport,
  sendDailyReportToParent,
} from '@/lib/api/preprimary';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useEcdChildrenForReports', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useEcdChildrenForReports(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useEcdChildrenForReports(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});

describe('useTodaysReports', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useTodaysReports('2026-08-21'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('INV-TIME-001: queries the tenant reporting day', async () => {
    vi.mocked(fetchTodaysReports).mockClear();
    renderHook(() => useTodaysReports('2026-08-21'), { wrapper });

    await waitFor(() => expect(fetchTodaysReports).toHaveBeenCalledWith('t1', '2026-08-21'));
  });

  it('pins the tenant day once for a read/edit/write page lifetime', () => {
    tenantTodayMock.mockClear();
    const { result, rerender } = renderHook(() => useDailyReportDay(), { wrapper });
    expect(result.current.today).toBe('2026-08-21');
    tenantTodayMock.mockReturnValue('2026-08-22');
    rerender();
    expect(result.current.today).toBe('2026-08-21');
    expect(tenantTodayMock).toHaveBeenCalledTimes(1);
    tenantTodayMock.mockReturnValue('2026-08-21');
  });
});

describe('useChildReport', () => {
  it('returns query object when studentId provided', () => {
    const { result } = renderHook(() => useChildReport('student-1', '2026-08-21'), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is idle when studentId is not provided', () => {
    const { result } = renderHook(() => useChildReport(undefined, '2026-08-21'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('INV-TIME-001: fetches the selected child report for the tenant day', async () => {
    vi.mocked(fetchChildReport).mockClear();
    renderHook(() => useChildReport('student-1', '2026-08-21'), { wrapper });

    await waitFor(() => expect(fetchChildReport).toHaveBeenCalledWith('student-1', '2026-08-21'));
  });
});

describe('useSaveDailyReport', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useSaveDailyReport('student-1', '2026-08-21'), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useSaveDailyReport('student-1', '2026-08-21'), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  it('INV-TIME-001: persists daily_activity_reports.report_date as the tenant day', async () => {
    vi.mocked(saveDailyActivityReport).mockClear();
    const { result } = renderHook(() => useSaveDailyReport('student-1', '2026-08-21'), { wrapper });
    const data = { mood: 'happy' } as any;

    await result.current.mutateAsync(data);

    expect(saveDailyActivityReport).toHaveBeenCalledWith('t1', 'student-1', '2026-08-21', data, 'u1');
  });
});

describe('useSendReportToParent', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useSendReportToParent('student-1', '2026-08-21'), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useSendReportToParent('student-1', '2026-08-21'), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  it('INV-TIME-001: sends the report identified by the tenant day', async () => {
    vi.mocked(sendDailyReportToParent).mockClear();
    const { result } = renderHook(() => useSendReportToParent('student-1', '2026-08-21'), { wrapper });

    await result.current.mutateAsync();

    expect(sendDailyReportToParent).toHaveBeenCalledWith('student-1', '2026-08-21');
  });
});
