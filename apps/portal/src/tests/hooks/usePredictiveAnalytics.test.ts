import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockFetchRiskAlerts = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({ profile: { id: 'user-1', tenant_id: 'tenant-abc' } })),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('@/lib/api/analytics', () => ({ fetchRiskAlerts: mockFetchRiskAlerts }));

import { useRiskAlerts } from '@/hooks/usePredictiveAnalytics';

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useRiskAlerts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('passes only the filters to fetchRiskAlerts, never the tenant id string', async () => {
    // The tenant id spread into query params ({...'tenant-abc'} => 0:'t', 1:'e'...) is a 400.
    mockFetchRiskAlerts.mockResolvedValue([]);
    const filters = { status: 'new', severity: 'high' };
    const { result } = renderHook(() => useRiskAlerts(filters), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFetchRiskAlerts).toHaveBeenCalledTimes(1);
    expect(mockFetchRiskAlerts).toHaveBeenCalledWith(filters);
  });
});
