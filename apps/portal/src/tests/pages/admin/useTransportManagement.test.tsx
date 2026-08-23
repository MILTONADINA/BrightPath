import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const transportQueries = vi.hoisted(() => ({
  routesError: null as Error | null,
  statsError: null as Error | null,
  refetchRoutes: vi.fn(),
  refetchStats: vi.fn(),
}));

vi.mock('@/hooks/useTransport', () => ({
  useTransportRoutes: () => ({ data: [], isLoading: false, error: transportQueries.routesError, refetch: transportQueries.refetchRoutes }),
  useTransportStats: () => ({ data: {}, isLoading: false, error: transportQueries.statsError, refetch: transportQueries.refetchStats }),
  useCreateTransportRoute: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTransportRoute: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTransportRoute: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

import { useTransportManagement } from '@/pages/admin/hooks/useTransportManagement';

beforeEach(() => {
  transportQueries.routesError = null;
  transportQueries.statsError = null;
  transportQueries.refetchRoutes.mockReset().mockResolvedValue(undefined);
  transportQueries.refetchStats.mockReset().mockResolvedValue(undefined);
});

describe('useTransportManagement read contract', () => {
  it.each(['routesError', 'statsError'] as const)('REGRESSION INV-TRUTH-001: preserves %s and retries both reads', async (errorKey) => {
    const outage = new Error(`${errorKey} unavailable`);
    transportQueries[errorKey] = outage;
    const { result } = renderHook(() => useTransportManagement());

    expect(result.current.error).toBe(outage);
    await act(async () => { await result.current.refetch(); });
    expect(transportQueries.refetchRoutes).toHaveBeenCalledTimes(1);
    expect(transportQueries.refetchStats).toHaveBeenCalledTimes(1);
  });
});
