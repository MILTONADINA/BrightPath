import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const fetchCurrentUsageMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/analytics', () => ({ fetchCurrentUsage: fetchCurrentUsageMock }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

import { useUsageTracking } from '@/hooks/useUsageTracking';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useUsageTracking', () => {
  beforeEach(() => {
    fetchCurrentUsageMock.mockReset();
    fetchCurrentUsageMock.mockResolvedValue({
      seats_used: 11, staff_count: 22, sms_sent: 33, whatsapp_sent: 44,
      storage_gb: 5.5, api_calls: null,
    });
  });

  it('returns expected shape', () => {
    const { result } = renderHook(() => useUsageTracking(), { wrapper });
    expect(result.current).toHaveProperty('currentUsage');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
    expect(result.current).toHaveProperty('trackUsage');
  });

  it('trackUsage is a function', () => {
    const { result } = renderHook(() => useUsageTracking(), { wrapper });
    expect(typeof result.current.trackUsage).toBe('function');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useUsageTracking(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('trackUsage resolves without throwing', async () => {
    const { result } = renderHook(() => useUsageTracking(), { wrapper });
    await expect(result.current.trackUsage('sms')).resolves.toBeUndefined();
  });

  it('exposes a rejected usage request to the page', async () => {
    fetchCurrentUsageMock.mockRejectedValue(new Error('usage unavailable'));
    const { result } = renderHook(() => useUsageTracking(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeTruthy());

    expect(result.current.currentUsage).toBeUndefined();
  });
});
