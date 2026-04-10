import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchCurrentUsage: vi.fn().mockResolvedValue({ sms: 10, whatsapp: 5, api_calls: 100 }),
}));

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
  it('returns expected shape', () => {
    const { result } = renderHook(() => useUsageTracking(), { wrapper });
    expect(result.current).toHaveProperty('currentUsage');
    expect(result.current).toHaveProperty('isLoading');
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
});
