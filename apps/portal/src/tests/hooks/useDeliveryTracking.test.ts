import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  getDeliveryStatus: vi.fn().mockResolvedValue({ message_id: 'msg1', status: 'delivered' }),
}));

import { useDeliveryTracking } from '@/hooks/useDeliveryTracking';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDeliveryTracking', () => {
  it('returns defined result without messageId', () => {
    const { result } = renderHook(() => useDeliveryTracking(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('fetches delivery status when messageId provided', async () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.deliveryStatus).toBeDefined();
  });

  it('exposes error from the query (null when successful)', async () => {
    const { result } = renderHook(() => useDeliveryTracking('msg1'), { wrapper });
    expect('error' in result.current).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
  });

  it('does not fetch when messageId is undefined', () => {
    const { result } = renderHook(() => useDeliveryTracking(undefined), { wrapper });
    expect(result.current.deliveryStatus).toBeUndefined();
  });
});
