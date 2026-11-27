import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/counseling', () => ({
  fetchSchoolCounselingSessions: vi.fn().mockResolvedValue([]),
  fetchWelfareRecords: vi.fn().mockResolvedValue([]),
  createSchoolCounselingSession: vi.fn().mockResolvedValue({ id: 'session-1' }),
  updateSessionStatus: vi.fn().mockResolvedValue({ id: 'session-1', status: 'completed' }),
  createWelfareRecord: vi.fn().mockResolvedValue({ id: 'welfare-1' }),
  updateWelfareStatus: vi.fn().mockResolvedValue({ id: 'welfare-1', status: 'resolved' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

import * as counselingApi from '@/lib/api/counseling';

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

import {
  useCounselingSessions,
  useWelfareRecords,
  useCreateSession,
  useUpdateSessionStatus,
  useCreateWelfareRecord,
  useUpdateWelfareStatus,
} from '@/hooks/useCounseling';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCounselingSessions', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useCounselingSessions(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('uses server-derived scope when the profile has no school_id', async () => {
    renderHook(() => useCounselingSessions(), { wrapper });
    await waitFor(() =>
      expect(counselingApi.fetchSchoolCounselingSessions).toHaveBeenCalledWith(),
    );
  });
});

describe('useWelfareRecords', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useWelfareRecords(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('uses server-derived scope when the profile has no school_id', async () => {
    renderHook(() => useWelfareRecords(), { wrapper });
    await waitFor(() =>
      expect(counselingApi.fetchWelfareRecords).toHaveBeenCalledWith(),
    );
  });
});

describe('useCreateSession', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useCreateSession(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateSession(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useUpdateSessionStatus', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUpdateSessionStatus(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useCreateWelfareRecord', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useCreateWelfareRecord(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateWelfareRecord(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useUpdateWelfareStatus', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUpdateWelfareStatus(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});
