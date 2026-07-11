import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

vi.mock('@/lib/api/financial', () => ({
  fetchAllSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchRecentSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchUpcomingDueInvoices: vi.fn().mockResolvedValue([]),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useBillingDashboard } from '@/hooks/useBillingDashboard';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBillingDashboard', () => {
  it('returns stats, recentActivity, upcomingDue, isLoading, and error', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('stats');
    expect(result.current).toHaveProperty('recentActivity');
    expect(result.current).toHaveProperty('upcomingDue');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
  });

  it('surfaces a query error so the page ErrorState branch is reachable', async () => {
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockRejectedValueOnce(
      new Error('boom')
    );
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect((result.current.error as Error).message).toBe('boom');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('recentActivity is undefined or array initially', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    const { recentActivity } = result.current;
    expect(recentActivity === undefined || Array.isArray(recentActivity)).toBe(true);
  });

  it('upcomingDue is undefined or array initially', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    const { upcomingDue } = result.current;
    expect(upcomingDue === undefined || Array.isArray(upcomingDue)).toBe(true);
  });
});
