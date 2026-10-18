import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  stats: vi.fn(),
  subscription: vi.fn(),
  schools: vi.fn(),
  metrics: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('@/lib/api/owner', () => ({
  fetchOwnerContext: mocks.context,
  fetchNetworkStats: mocks.stats,
  fetchNetworkSubscription: mocks.subscription,
  fetchDashboardSchools: mocks.schools,
  fetchDashboardMetrics: mocks.metrics,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-r101' } }),
}));
vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { useOwnerDashboardData } from './useOwnerDashboardData';

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('owner subscription outage observability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.context.mockResolvedValue({ organization_id: 'org-r101' });
    mocks.stats.mockResolvedValue({
      totalSchools: 1,
      totalStudents: 2,
      totalStaff: 3,
    });
    mocks.schools.mockResolvedValue([]);
    mocks.metrics.mockResolvedValue(null);
  });

  it('exposes the tagged error, unavailable label, and retry instead of Free Tier', async () => {
    mocks.subscription.mockRejectedValue(
      new Error('subscription API unavailable R101'),
    );
    const { result } = renderHook(() => useOwnerDashboardData(''), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.subscriptionError).toBeTruthy());
    expect(result.current.subscriptionError?.message).toBe(
      'subscription API unavailable R101',
    );
    expect(result.current.subscription?.plan_catalog?.display_name).toBe(
      'Subscription unavailable',
    );
    expect(result.current.subscription?.plan_catalog?.display_name).not.toBe(
      'Free Tier',
    );
    expect(result.current.retrySubscription).toBeTypeOf('function');
    expect(mocks.toastError).toHaveBeenCalledWith(
      'Unable to load subscription',
      expect.objectContaining({
        action: expect.objectContaining({ label: 'Retry' }),
      }),
    );
    const retry = mocks.toastError.mock.calls[0][1].action.onClick;
    mocks.subscription.mockResolvedValue({
      plan_catalog: { display_name: 'Paid Network R101' },
    });
    act(() => retry());
    await waitFor(() => expect(mocks.subscription).toHaveBeenCalledTimes(2));
  });

  it('preserves a successful null subscription as the genuine free-tier signal', async () => {
    mocks.subscription.mockResolvedValue(null);
    const { result } = renderHook(() => useOwnerDashboardData(''), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(mocks.subscription).toHaveBeenCalled());
    expect(result.current.subscriptionError).toBeNull();
    expect(result.current.subscription).toBeNull();
  });
});
