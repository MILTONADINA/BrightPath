import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

const { fetchFeeReminderRules } = vi.hoisted(() => ({
  fetchFeeReminderRules: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => ({ fetchFeeReminderRules }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'u-1',
      tenant_id: 'tenant-1',
      organization_id: 'organization-1',
      status: 'active',
    },
    roles: [{ role: 'finance' }],
    user: { id: 'u-1' },
  }),
}));

import { useFeeReminderRules } from '@/hooks/useFeeReminders/rules';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const rule = (id: string) => ({
  id,
  tenant_id: 'tenant-1',
  name: `Rule ${id}`,
  trigger_type: 'before_due' as const,
  days_offset: 3,
  channels: ['sms'],
  is_enabled: true,
  created_at: '2026-08-25T00:00:00.000Z',
});

describe('useFeeReminderRules continuation recovery', () => {
  it('retains the first page across failure and appends the retry result', async () => {
    fetchFeeReminderRules.mockReset();
    const first = Array.from({ length: 100 }, (_unused, index) =>
      rule(`rule-${index + 1}`),
    );
    let continuationAttempts = 0;
    fetchFeeReminderRules.mockImplementation(
      async (params?: { after?: string }) => {
        if (!params?.after) {
          return {
            data: first,
            meta: {
              total: 101,
              limit: 100,
              hasMore: true,
              nextCursor: 'older-100',
            },
          };
        }
        continuationAttempts += 1;
        if (continuationAttempts === 1) {
          throw new Error('continuation unavailable');
        }
        return {
          data: [rule('rule-101')],
          meta: {
            total: 101,
            limit: 100,
            hasMore: false,
            nextCursor: null,
          },
        };
      },
    );
    const { result } = renderHook(() => useFeeReminderRules(), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(100));
    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() =>
      expect(result.current.loadMoreError).toEqual(
        expect.objectContaining({ message: 'continuation unavailable' }),
      ),
    );
    expect(result.current.data).toHaveLength(100);
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.data).toHaveLength(101));
    expect(result.current.data?.slice(-1)[0]?.id).toBe('rule-101');
    expect(result.current.loadMoreError).toBeNull();
  });

  it('surfaces a failed authorization refetch despite retained reminder rows', async () => {
    fetchFeeReminderRules.mockReset();
    const forbidden = Object.assign(new Error('forbidden'), {
      response: { status: 403 },
    });
    fetchFeeReminderRules
      .mockResolvedValueOnce({
        data: [rule('rule-1')],
        meta: {
          total: 1,
          activeTotal: 1,
          limit: 100,
          hasMore: false,
          nextCursor: null,
        },
      })
      .mockRejectedValueOnce(forbidden);

    const { result } = renderHook(() => useFeeReminderRules(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(forbidden);
    expect(result.current.loadMoreError).toBeNull();
  });

  it('quarantines a 409 continuation and restarts reminder rules at page one', async () => {
    fetchFeeReminderRules.mockReset();
    const changed = Object.assign(new Error('rule snapshot changed'), {
      response: { status: 409 },
    });
    fetchFeeReminderRules
      .mockResolvedValueOnce({
        data: [rule('rule-old')],
        meta: { total: 2, activeTotal: 2, limit: 100, generation: 'a'.repeat(32), hasMore: true, nextCursor: 'older-rule' },
      })
      .mockRejectedValueOnce(changed)
      .mockResolvedValueOnce({
        data: [rule('rule-restarted')],
        meta: { total: 1, activeTotal: 1, limit: 100, generation: 'b'.repeat(32), hasMore: false, nextCursor: null },
      });

    const { result } = renderHook(() => useFeeReminderRules(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.total).toBeUndefined();
    expect(result.current.activeTotal).toBeUndefined();
    expect(result.current.loadMoreError).toBeNull();

    await act(async () => {
      await result.current.restartFromFirstPage();
    });
    await waitFor(() => expect(result.current.data?.[0]?.id).toBe('rule-restarted'));
    expect(fetchFeeReminderRules).toHaveBeenNthCalledWith(3, { limit: 100 });
  });
});
