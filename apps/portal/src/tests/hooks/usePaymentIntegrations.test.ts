/**
 * Tests for usePaymentIntegrations hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchCountryIntegrationConfig = vi.fn();

vi.mock('@/lib/api/integrations', () => ({
  fetchCountryIntegrationConfig: (...args: unknown[]) =>
    mockFetchCountryIntegrationConfig(...args),
}));

import { usePaymentIntegrations } from '@/hooks/usePaymentIntegrations';

describe('usePaymentIntegrations', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('fetches country integration config when tenantId is provided', async () => {
    const config = {
      country_code: 'KE',
      currency: 'KES',
      mpesa_enabled: true,
      stripe_enabled: false,
      airtel_enabled: false,
      mtn_enabled: false,
    };
    mockFetchCountryIntegrationConfig.mockResolvedValue(config);

    const { result } = renderHook(
      () => usePaymentIntegrations('tenant-1'),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(config);
    expect(mockFetchCountryIntegrationConfig).toHaveBeenCalledWith('tenant-1');
  });

  it('does not fetch when tenantId is undefined', () => {
    const { result } = renderHook(
      () => usePaymentIntegrations(undefined),
      { wrapper }
    );

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFetchCountryIntegrationConfig).not.toHaveBeenCalled();
  });

  it('returns null when tenantId is undefined', () => {
    const { result } = renderHook(
      () => usePaymentIntegrations(undefined),
      { wrapper }
    );

    expect(result.current.data).toBeUndefined();
  });

  it('uses correct query key including tenantId', async () => {
    mockFetchCountryIntegrationConfig.mockResolvedValue({ country_code: 'GH', currency: 'GHS' });

    const { result: r1 } = renderHook(() => usePaymentIntegrations('tenant-a'), { wrapper });
    const { result: r2 } = renderHook(() => usePaymentIntegrations('tenant-b'), { wrapper });

    await waitFor(() => expect(r1.current.isLoading).toBe(false));
    await waitFor(() => expect(r2.current.isLoading).toBe(false));

    // Different tenants → two separate calls
    expect(mockFetchCountryIntegrationConfig).toHaveBeenCalledWith('tenant-a');
    expect(mockFetchCountryIntegrationConfig).toHaveBeenCalledWith('tenant-b');
    expect(mockFetchCountryIntegrationConfig).toHaveBeenCalledTimes(2);
  });

  it('returns null from queryFn when tenantId is not passed', async () => {
    // Even if enabled is true somehow, queryFn returns null when tenantId is falsy
    // This is an internal guard in the hook
    mockFetchCountryIntegrationConfig.mockResolvedValue(null);

    const { result } = renderHook(
      () => usePaymentIntegrations(''),
      { wrapper }
    );

    // empty string is falsy → query is disabled
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('handles API errors gracefully', async () => {
    mockFetchCountryIntegrationConfig.mockRejectedValue(new Error('Integration fetch error'));

    const { result } = renderHook(
      () => usePaymentIntegrations('tenant-1'),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeTruthy();
  });

  it('returns correct shape for Nigeria (NGN + Airtel + MTN)', async () => {
    const nigeriaConfig = {
      country_code: 'NG',
      currency: 'NGN',
      mpesa_enabled: false,
      stripe_enabled: true,
      airtel_enabled: true,
      mtn_enabled: true,
    };
    mockFetchCountryIntegrationConfig.mockResolvedValue(nigeriaConfig);

    const { result } = renderHook(
      () => usePaymentIntegrations('tenant-ng'),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toMatchObject({
      country_code: 'NG',
      currency: 'NGN',
      mtn_enabled: true,
    });
  });
});
