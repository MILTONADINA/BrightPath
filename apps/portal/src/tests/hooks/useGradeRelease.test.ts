import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/principal', () => ({
  fetchCurrentTermForRelease: vi.fn().mockResolvedValue({
    id: 'term1',
    name: 'Term 1 2024',
    start_date: '2024-01-15',
    end_date: '2024-04-30',
  }),
  fetchTermAssessments: vi.fn().mockResolvedValue([
    { id: 'a1', name: 'Mid-Term Exam', status: 'verified', subject: 'Mathematics' },
  ]),
  fetchGradeStats: vi.fn().mockResolvedValue({
    totalAssessments: 10,
    verifiedCount: 8,
    releasedCount: 2,
    pendingCount: 0,
  }),
  fetchTotalActiveStudents: vi.fn().mockResolvedValue(120),
  publishAssessments: vi.fn().mockResolvedValue({ published: 5 }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'principal' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCurrentTermForRelease,
  useTermAssessments,
  useGradeStats,
  useTotalActiveStudents,
  usePublishAssessments,
} from '@/hooks/useGradeRelease';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGradeRelease', () => {
  it('useCurrentTermForRelease returns query result', () => {
    const { result } = renderHook(() => useCurrentTermForRelease(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useTermAssessments is disabled without termId', () => {
    const { result } = renderHook(() => useTermAssessments(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useTermAssessments fetches when termId provided', () => {
    const { result } = renderHook(() => useTermAssessments('term1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('useGradeStats is disabled without termId', () => {
    const { result } = renderHook(() => useGradeStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useGradeStats fetches when termId provided', () => {
    const { result } = renderHook(() => useGradeStats('term1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('useTotalActiveStudents returns query result', () => {
    const { result } = renderHook(() => useTotalActiveStudents(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('usePublishAssessments returns mutation', () => {
    const { result } = renderHook(() => usePublishAssessments(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });
});
