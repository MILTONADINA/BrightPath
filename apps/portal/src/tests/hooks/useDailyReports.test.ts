import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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
  useTodaysReports,
  useChildReport,
  useSaveDailyReport,
  useSendReportToParent,
} from '@/hooks/useDailyReports';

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
    const { result } = renderHook(() => useTodaysReports(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useChildReport', () => {
  it('returns query object when studentId provided', () => {
    const { result } = renderHook(() => useChildReport('student-1'), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is idle when studentId is not provided', () => {
    const { result } = renderHook(() => useChildReport(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useSaveDailyReport', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useSaveDailyReport('student-1'), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useSaveDailyReport('student-1'), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useSendReportToParent', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useSendReportToParent('student-1'), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useSendReportToParent('student-1'), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});
