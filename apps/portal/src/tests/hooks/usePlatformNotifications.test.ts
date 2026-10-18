import { describe, expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { type ReactNode } from 'react';

import { usePlatformNotifications } from '@/hooks/usePlatformNotifications';

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('usePlatformNotifications', () => {
  it('marks delivery analytics unavailable without fabricating provider outcomes', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      available: false,
      unavailableReason:
        'Delivery analytics are unavailable until provider outcomes are stored in a canonical platform ledger.',
      notifications: [],
      dailyStats: [],
      totalSent: 0,
      delivered: 0,
      opened: 0,
      failed: 0,
    });
  });

  it('does not label recipient read state as delivery or open telemetry', async () => {
    const { result } = renderHook(() => usePlatformNotifications(), { wrapper });

    await waitFor(() => expect(result.current.data?.available).toBe(false));
    expect(result.current.data?.notifications).toHaveLength(0);
    expect(result.current.data?.dailyStats).toHaveLength(0);
  });
});
