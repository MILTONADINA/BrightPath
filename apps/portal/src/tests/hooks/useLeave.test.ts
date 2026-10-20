import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';

// R73: the hooks call backendApi (axios instance, envelope auto-unwrapped),
// NOT the resource-namespace `api` object which has no .get/.post.
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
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

  // R58: the backend returns the RAW row (Int total_days + nested
  // staff.profiles.full_name). The mapper must surface days_requested (the field
  // the HR pages read) and preserve the staff profile for the name column —
  // the prior pages read days_requested/staff.first_name = undefined.
  it('maps the real backend page row (requested_days -> days_requested, category and staff profile preserved)', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'lr1',
            staff_id: 'st1',
            leave_type: 'annual',
            start_date: '2026-01-01',
            end_date: '2026-01-05',
            requested_days: '5.00',
            decided_days: null,
            version: 1,
            reason_category: 'FAMILY',
            status: 'pending',
            staff: { id: 'st1', staff_number: 'EMP-1', profiles: { full_name: 'Jane Doe' } },
          },
          {
            id: 'lr2',
            staff_id: 'st1',
            leave_type: 'sick',
            start_date: '2026-02-01',
            end_date: '2026-02-01',
            reason_category: null,
            status: 'approved',
          },
        ],
        meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const { result } = renderHook(() => useLeaveRequests(), { wrapper });
    await waitFor(() => expect(result.current.data?.length).toBe(2));
    const [row, noDays] = result.current.data!;
    expect(row.days_requested).toBe(5);
    expect(row.reason_category).toBe('FAMILY');
    expect(row.reason).toBeUndefined();
    expect(row.staff?.profiles?.full_name).toBe('Jane Doe');
    // a row without requested_days is never read as a zero-day request
    expect(noDays.days_requested).toBeNull();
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

  // R38-05: the POST body must match the backend CreateLeaveRequestDto whitelist
  // — carry `total_days` (>=1) and NEVER the read-only `days_requested` field
  // (forbidNonWhitelisted would 400 on it) nor a client `tenant_id`.
  it('R38-05: POSTs total_days (>=1) and never days_requested/tenant_id', async () => {
    const postMock = vi.mocked(backendApi.post);
    postMock.mockClear();

    const { result } = renderHook(() => useCreateLeaveRequest(), { wrapper });
    await result.current.mutateAsync({
      staff_id: '11111111-1111-4111-8111-111111111111',
      leave_type: 'annual',
      start_date: '2025-06-01',
      end_date: '2025-06-05',
      total_days: 5,
      reason: 'Family vacation request',
    });

    await waitFor(() => expect(postMock).toHaveBeenCalled());
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/staff/leave/requests');
    const payload = body as Record<string, unknown>;
    expect(payload.total_days).toBe(5);
    expect(payload.total_days as number).toBeGreaterThanOrEqual(1);
    expect(payload).not.toHaveProperty('days_requested');
    expect(payload).not.toHaveProperty('tenant_id');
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

describe('live HR decisions carry the reviewed version', () => {
  it('approves through /decisions with expected_version, never /approve', async () => {
    vi.mocked(backendApi.post).mockClear();
    const { result } = renderHook(() => useApproveLeave(), { wrapper });
    await act(async () => { result.current.mutate({ id: 'lr1', version: 4 }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(backendApi.post).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', expect.objectContaining({
      decision: 'APPROVED',
      expected_version: 4,
    }));
    expect(vi.mocked(backendApi.post).mock.calls.map((c) => c[0])).not.toContain('/staff/leave/requests/lr1/approve');
  });

  it('rejects through /decisions with expected_version and the reason', async () => {
    vi.mocked(backendApi.post).mockClear();
    const { result } = renderHook(() => useRejectLeave(), { wrapper });
    await act(async () => { result.current.mutate({ id: 'lr1', version: 7, reason: 'No cover' }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(backendApi.post).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', expect.objectContaining({
      decision: 'REJECTED',
      expected_version: 7,
      reason: 'No cover',
    }));
  });

  it('refuses to send a decision for a row without a version', async () => {
    vi.mocked(backendApi.post).mockClear();
    const { result } = renderHook(() => useApproveLeave(), { wrapper });
    await act(async () => { result.current.mutate({ id: 'lr1', version: undefined }); });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});

describe('useCancelLeave', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCancelLeave(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
