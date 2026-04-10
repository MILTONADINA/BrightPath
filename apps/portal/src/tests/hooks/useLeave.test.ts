import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'lr1' } }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({}),
  },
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
  useLeaveRequests,
  useLeaveRequestsByStaff,
  useLeaveBalance,
  useCreateLeaveRequest,
  useApproveLeave,
  useRejectLeave,
  useCancelLeave,
} from '@/hooks/useLeave';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useLeaveRequests', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLeaveRequests(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts a status filter', () => {
    const { result } = renderHook(() => useLeaveRequests('pending'), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useLeaveRequestsByStaff', () => {
  it('returns query object when staffId provided', () => {
    const { result } = renderHook(() => useLeaveRequestsByStaff('staff1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when staffId is empty', () => {
    const { result } = renderHook(() => useLeaveRequestsByStaff(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useLeaveBalance', () => {
  it('returns query object for a staffId', () => {
    const { result } = renderHook(() => useLeaveBalance('staff1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when staffId is empty', () => {
    const { result } = renderHook(() => useLeaveBalance(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateLeaveRequest', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useCreateLeaveRequest(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useApproveLeave', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useApproveLeave(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useRejectLeave', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useRejectLeave(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCancelLeave', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCancelLeave(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
