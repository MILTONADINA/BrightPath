import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: apiGet } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-r101', tenant_id: 'tenant-r101' } }),
}));

import { useActivities, useActivityPage, useRecentTeacherActivity } from './useActivityFeed';

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('activity feed outage observability', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['tenant', () => useActivities(7)],
    ['teacher', () => useRecentTeacherActivity('teacher-r101', 7)],
  ])(
    '%s feed exposes a tagged rejection instead of []',
    async (_name, useHook) => {
      apiGet.mockRejectedValue(new Error(`${_name} feed unavailable R101`));
      const { result } = renderHook(useHook, { wrapper: makeWrapper() });

      await waitFor(() =>
        expect((result.current as { isError: boolean }).isError).toBe(true),
      );
      expect((result.current as { data?: unknown }).data).toBeUndefined();
      expect((result.current as { error: Error }).error.message).toContain(
        'unavailable R101',
      );
    },
  );

  it('preserves a successful genuinely quiet feed as []', async () => {
    apiGet.mockResolvedValue({ data: [] });
    const { result } = renderHook(() => useActivities(7), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
    expect(result.current.data).toEqual([]);
  });

  it('sends the canonical category before pagination and preserves authoritative metadata', async () => {
    apiGet.mockResolvedValue({
      data: {
        data: [{
          id: 'payment-101',
          tenant_id: 'tenant-r101',
          user_id: 'user-r101',
          action: 'payment.recorded',
          entity_type: 'payment',
          entity_id: 'payment-101',
          created_at: '2026-08-24T00:00:00.000Z',
        }],
        meta: {
          limit: 50,
          hasMore: true,
          nextCursor: 'cursor-2',
          categories: [{ value: 'payments', label: 'Payments and invoices' }],
        },
      },
    });
    const { result } = renderHook(
      () => useActivityPage({ limit: 50, after: 'cursor-1', category: 'payments' }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiGet).toHaveBeenCalledWith('/analytics/activity-feed', {
      params: { limit: 50, after: 'cursor-1', category: 'payments' },
    });
    expect(result.current.data?.data[0].id).toBe('payment-101');
    expect(result.current.data?.meta.nextCursor).toBe('cursor-2');
    expect(apiGet.mock.calls[0][1].params).not.toHaveProperty('offset');
    expect(result.current.data?.meta.categories[0].value).toBe('payments');
  });
});
