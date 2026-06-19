import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/matron', () => ({
  fetchMatronStats: vi.fn().mockResolvedValue({ totalStudents: 50, welfareIssues: 3 }),
  fetchDormitories: vi.fn().mockResolvedValue([]),
  fetchWelfareRecords: vi.fn().mockResolvedValue([]),
  fetchBoardingStudents: vi.fn().mockResolvedValue([]),
  updateWelfareStatus: vi.fn().mockResolvedValue({ id: 'w1', status: 'resolved' }),
  createWelfareRecord: vi.fn().mockResolvedValue({ id: 'w1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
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

import {
  useMatronStats,
  useMatronDormitories,
  useWelfareRecords,
  useBoardingStudents,
  useUpdateWelfareStatus,
  useCreateWelfareRecord,
} from '@/hooks/useMatron';
import * as matronApi from '@/lib/api/matron';

beforeEach(() => {
  vi.clearAllMocks();
});

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMatronStats', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useMatronStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMatronDormitories', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useMatronDormitories(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useWelfareRecords', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useWelfareRecords(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts limit parameter', () => {
    const { result } = renderHook(() => useWelfareRecords(20), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useBoardingStudents', () => {
  it('is disabled without a searchTerm', () => {
    const { result } = renderHook(() => useBoardingStudents(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is enabled when searchTerm is provided', () => {
    const { result } = renderHook(() => useBoardingStudents('John', 10), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useUpdateWelfareStatus', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useUpdateWelfareStatus(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCreateWelfareRecord', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateWelfareRecord(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  // R25-09/R25-06: the hook MUST call createWelfareRecord(tenant_id, input) with
  // the tenant id FIRST and inject requestedBy from the authenticated profile —
  // not pass the tenant id where the input object is expected.
  it('calls createWelfareRecord tenant-first and injects requestedBy', async () => {
    const { result } = renderHook(() => useCreateWelfareRecord(), { wrapper });
    result.current.mutate({
      studentId: 's1',
      type: 'health',
      description: 'Fever',
      priority: 'high',
    });
    await waitFor(() => expect(matronApi.createWelfareRecord).toHaveBeenCalled());
    expect(matronApi.createWelfareRecord).toHaveBeenCalledWith('t1', {
      studentId: 's1',
      type: 'health',
      description: 'Fever',
      priority: 'high',
      requestedBy: 'u1',
    });
  });
});

describe('useBoardingStudents call args', () => {
  // R25-09: the hook passes (tenant_id, searchTerm, limit) — the tenant id must
  // be the FIRST arg so the real search term is not shifted into it.
  it('calls fetchBoardingStudents with the tenant id first', async () => {
    renderHook(() => useBoardingStudents('John', 10), { wrapper });
    await waitFor(() =>
      expect(matronApi.fetchBoardingStudents).toHaveBeenCalled()
    );
    expect(matronApi.fetchBoardingStudents).toHaveBeenCalledWith('t1', 'John', 10);
  });
});
