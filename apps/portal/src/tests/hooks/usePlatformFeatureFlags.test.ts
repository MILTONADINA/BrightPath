/**
 * Tests for usePlatformFeatureFlags hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockGetAll = vi.fn();
const mockToggle = vi.fn();
const mockToast = vi.fn();

vi.mock('@/lib/featureFlags', () => ({
  featureFlags: {
    getAll: (...args: unknown[]) => mockGetAll(...args),
    toggle: (...args: unknown[]) => mockToggle(...args),
  },
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlatformFeatureFlags } from '@/hooks/usePlatformFeatureFlags';

const sampleFlags = {
  advanced_analytics: true,
  ai_grading: false,
  multi_campus: true,
  sms_blast: false,
};

describe('usePlatformFeatureFlags', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('fetches all feature flags on mount', async () => {
    mockGetAll.mockResolvedValue(sampleFlags);

    const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(sampleFlags);
    expect(mockGetAll).toHaveBeenCalled();
  });

  it('exposes toggleMutation on the hook result', () => {
    mockGetAll.mockResolvedValue(sampleFlags);

    const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });

    expect(result.current.toggleMutation).toBeDefined();
    expect(typeof result.current.toggleMutation.mutate).toBe('function');
  });

  it('is in loading state before the query resolves', () => {
    mockGetAll.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });

    expect(result.current.isLoading).toBe(true);
  });

  it('returns error state when getAll fails', async () => {
    mockGetAll.mockRejectedValue(new Error('Flags unavailable'));

    const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  describe('toggleMutation', () => {
    it('calls featureFlags.toggle with the correct key and value', async () => {
      mockGetAll.mockResolvedValue(sampleFlags);
      mockToggle.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        result.current.toggleMutation.mutate({ key: 'ai_grading', value: true });
      });

      await waitFor(() => expect(result.current.toggleMutation.isSuccess).toBe(true));

      expect(mockToggle).toHaveBeenCalledWith('ai_grading', true);
    });

    it('shows a success toast after a successful toggle', async () => {
      mockGetAll.mockResolvedValue(sampleFlags);
      mockToggle.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        result.current.toggleMutation.mutate({ key: 'multi_campus', value: false });
      });

      await waitFor(() => expect(result.current.toggleMutation.isSuccess).toBe(true));

      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Feature flag updated' })
      );
    });

    it('invalidates platform-feature-flags cache on success', async () => {
      mockGetAll.mockResolvedValue(sampleFlags);
      mockToggle.mockResolvedValue(undefined);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        result.current.toggleMutation.mutate({ key: 'sms_blast', value: true });
      });

      await waitFor(() => expect(result.current.toggleMutation.isSuccess).toBe(true));

      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['platform-feature-flags'] })
      );
    });

    it('shows a destructive error toast when toggle fails', async () => {
      mockGetAll.mockResolvedValue(sampleFlags);
      mockToggle.mockRejectedValue(new Error('Toggle failed'));

      const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        result.current.toggleMutation.mutate({ key: 'ai_grading', value: true });
      });

      await waitFor(() => expect(result.current.toggleMutation.isError).toBe(true));

      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Error',
          variant: 'destructive',
        })
      );
    });

    it('can toggle a flag from true to false', async () => {
      mockGetAll.mockResolvedValue(sampleFlags);
      mockToggle.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePlatformFeatureFlags(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        result.current.toggleMutation.mutate({ key: 'advanced_analytics', value: false });
      });

      await waitFor(() => expect(result.current.toggleMutation.isSuccess).toBe(true));

      expect(mockToggle).toHaveBeenCalledWith('advanced_analytics', false);
    });
  });
});
