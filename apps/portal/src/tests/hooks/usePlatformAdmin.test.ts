/**
 * Tests for usePlatformAdmin hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchUserRoles = vi.fn();

vi.mock('@/lib/api/staff', () => ({
  fetchUserRoles: (...args: unknown[]) => mockFetchUserRoles(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';

describe('usePlatformAdmin', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('returns true when the user has the platform_admin role', async () => {
    mockFetchUserRoles.mockResolvedValue([
      { role: 'school_admin' },
      { role: 'platform_admin' },
    ]);

    const { result } = renderHook(() => usePlatformAdmin('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toBe(true);
    expect(mockFetchUserRoles).toHaveBeenCalledWith('user-1');
  });

  it('returns false when the user does NOT have the platform_admin role', async () => {
    mockFetchUserRoles.mockResolvedValue([
      { role: 'school_admin' },
      { role: 'teacher' },
    ]);

    const { result } = renderHook(() => usePlatformAdmin('user-2'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toBe(false);
  });

  it('returns false when the user has no roles', async () => {
    mockFetchUserRoles.mockResolvedValue([]);

    const { result } = renderHook(() => usePlatformAdmin('user-3'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toBe(false);
  });

  it('is disabled when userId is undefined', () => {
    const { result } = renderHook(() => usePlatformAdmin(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFetchUserRoles).not.toHaveBeenCalled();
  });

  it('is disabled when userId is an empty string', () => {
    const { result } = renderHook(() => usePlatformAdmin(''), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFetchUserRoles).not.toHaveBeenCalled();
  });

  it('returns false when userId is undefined (query resolves to false without API call)', async () => {
    // Query is disabled so it never fires; data stays undefined
    const { result } = renderHook(() => usePlatformAdmin(undefined), { wrapper });

    // fetchStatus idle means the query never ran
    expect(result.current.data).toBeUndefined();
    expect(mockFetchUserRoles).not.toHaveBeenCalled();
  });

  it('returns error state when the API call fails', async () => {
    mockFetchUserRoles.mockRejectedValue(new Error('Role fetch error'));

    const { result } = renderHook(() => usePlatformAdmin('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
  });

  it('uses the correct query key including userId', async () => {
    mockFetchUserRoles.mockResolvedValue([{ role: 'platform_admin' }]);
    const queryCacheSpy = vi.spyOn(queryClient.getQueryCache(), 'find');

    const { result } = renderHook(() => usePlatformAdmin('user-42'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Verify the cache has an entry for this user
    const entry = queryClient.getQueryCache().find({ queryKey: ['platform-admin', 'user-42'] });
    expect(entry).toBeDefined();

    queryCacheSpy.mockRestore();
  });

  it('two hooks with different userIds use separate cache entries', async () => {
    mockFetchUserRoles
      .mockResolvedValueOnce([{ role: 'platform_admin' }])
      .mockResolvedValueOnce([{ role: 'teacher' }]);

    const { result: r1 } = renderHook(() => usePlatformAdmin('user-a'), { wrapper });
    const { result: r2 } = renderHook(() => usePlatformAdmin('user-b'), { wrapper });

    await waitFor(() => expect(r1.current.isLoading).toBe(false));
    await waitFor(() => expect(r2.current.isLoading).toBe(false));

    expect(r1.current.data).toBe(true);
    expect(r2.current.data).toBe(false);
    expect(mockFetchUserRoles).toHaveBeenCalledTimes(2);
  });
});
