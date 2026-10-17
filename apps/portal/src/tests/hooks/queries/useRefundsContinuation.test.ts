import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const financialApi = vi.hoisted(() => ({
  fetchRefunds: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => financialApi);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'u1',
      tenant_id: 't1',
      organization_id: 'org1',
      school_id: 'legacy-org1',
      status: 'active',
    },
    roles: [{ role: 'finance' }],
    user: { id: 'auth-u1' },
  }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn(),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { useRefunds } from '@/hooks/queries/usePayments';

describe('useRefunds continuation failures', () => {
  let queryClient: QueryClient;
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    financialApi.fetchRefunds.mockReset();
    sessionStorage.setItem('impersonation_session_id', 'imp-session-1');
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    sessionStorage.removeItem('impersonation_session_id');
  });

  it('keeps successful rows visible and retries the failed cursor in place', async () => {
    const firstRefund = { id: 'refund-new' };
    const olderRefund = { id: 'refund-old' };
    const failure = new Error('older refunds unavailable');
    financialApi.fetchRefunds
      .mockResolvedValueOnce({
        data: [firstRefund],
        meta: { total: 2, limit: 25, hasMore: true, nextCursor: 'refund-cursor', generation: 'g1' },
      })
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({
        data: [olderRefund],
        meta: { total: 2, limit: 25, hasMore: false, nextCursor: null, generation: 'g1' },
      });

    const { result } = renderHook(() => useRefunds({ limit: 25 }), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([firstRefund]));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.loadMoreError).toBe(failure));
    expect(result.current.data).toEqual([firstRefund]);
    expect(result.current.isError).toBe(false);
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.data).toEqual([firstRefund, olderRefund]));
    expect(result.current.loadMoreError).toBeNull();
    expect(financialApi.fetchRefunds).toHaveBeenNthCalledWith(3, {
      limit: 25,
      after: 'refund-cursor',
    });
  });

  it('still exposes a failed first page as an initial-load error', async () => {
    const failure = new Error('refund list unavailable');
    financialApi.fetchRefunds.mockRejectedValueOnce(failure);

    const { result } = renderHook(() => useRefunds({ limit: 25 }), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBe(failure);
    expect(result.current.loadMoreError).toBeNull();
  });

  it('surfaces a failed authorization refetch instead of masking it with cached pages', async () => {
    const firstRefund = { id: 'refund-new' };
    const forbidden = Object.assign(new Error('forbidden'), {
      response: { status: 403 },
    });
    financialApi.fetchRefunds
      .mockResolvedValueOnce({
        data: [firstRefund],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: 'a'.repeat(32) },
      })
      .mockRejectedValueOnce(forbidden);

    const { result } = renderHook(() => useRefunds({ limit: 25 }), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([firstRefund]));

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(forbidden);
    expect(result.current.loadMoreError).toBeNull();
  });

  it('quarantines a generation conflict and restarts without the stale cursor', async () => {
    const firstRefund = { id: 'refund-generation-a' };
    const refreshedRefund = { id: 'refund-generation-b' };
    const conflict = Object.assign(new Error('snapshot changed'), {
      response: { status: 409 },
    });
    financialApi.fetchRefunds
      .mockResolvedValueOnce({
        data: [firstRefund],
        meta: { total: 2, limit: 25, hasMore: true, nextCursor: 'stale-cursor', generation: 'a'.repeat(32) },
      })
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce({
        data: [refreshedRefund],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null, generation: 'b'.repeat(32) },
      });

    const { result } = renderHook(() => useRefunds({ limit: 25 }), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([firstRefund]));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.loadMoreError).toBeNull();

    await act(async () => {
      await result.current.restartFromFirstPage();
    });

    await waitFor(() => expect(result.current.data).toEqual([refreshedRefund]));
    expect(result.current.snapshotConflict).toBe(false);
    expect(financialApi.fetchRefunds).toHaveBeenNthCalledWith(3, { limit: 25 });
  });

  it('binds the refund cache to the complete authority context', async () => {
    financialApi.fetchRefunds.mockResolvedValueOnce({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null, generation: 'c'.repeat(32) },
    });

    renderHook(() => useRefunds({ limit: 25 }), { wrapper });
    await waitFor(() => expect(financialApi.fetchRefunds).toHaveBeenCalled());

    const key = queryClient.getQueryCache().getAll()[0]?.queryKey;
    expect(key?.[2]).toEqual({
      impersonationSessionId: 'imp-session-1',
      organizationId: 'org1',
      profileId: 'u1',
      profileStatus: 'active',
      roles: ['finance'],
      tenantId: 't1',
      userId: 'auth-u1',
    });
  });
});
