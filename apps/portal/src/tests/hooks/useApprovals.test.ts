import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/principal', () => ({
  fetchPendingAssessmentsForApproval: vi.fn().mockResolvedValue([]),
  fetchPendingLeaveRequests: vi.fn().mockResolvedValue([]),
  approveAssessment: vi.fn().mockResolvedValue({}),
  approveLeaveRequest: vi.fn().mockResolvedValue({}),
  denyLeaveRequest: vi.fn().mockResolvedValue({}),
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

import {
  usePendingAssessments,
  usePendingLeaveRequests,
  useApproveAssessment,
  useApproveLeaveRequest,
  useDenyLeaveRequest,
} from '@/hooks/useApprovals';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePendingAssessments', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => usePendingAssessments(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('usePendingLeaveRequests', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => usePendingLeaveRequests(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useApproveAssessment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useApproveAssessment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useApproveLeaveRequest', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useApproveLeaveRequest(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDenyLeaveRequest', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDenyLeaveRequest(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
