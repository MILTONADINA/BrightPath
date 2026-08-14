import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: apiGet } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-r101', tenant_id: 'tenant-r101' } }),
}));

import { useActivities, useRecentTeacherActivity } from './useActivityFeed';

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
});
