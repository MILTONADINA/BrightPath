import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/featureFlags', () => ({
  featureFlags: {
    isEnabled: vi.fn().mockResolvedValue(true),
    getAll: vi.fn().mockResolvedValue({
      per_schema_isolation: true,
      entitlements_v1: true,
      otp_signup: false,
      platform_console: false,
      payments_skeleton: true,
    }),
    toggle: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFeatureFlag, useFeatureFlags, useToggleFeatureFlag } from '@/hooks/useFeatureFlag';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFeatureFlag', () => {
  it('returns query result for a valid key', () => {
    const { result } = renderHook(() => useFeatureFlag('entitlements_v1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('works with per_schema_isolation key', () => {
    const { result } = renderHook(() => useFeatureFlag('per_schema_isolation'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('works with payments_skeleton key', () => {
    const { result } = renderHook(() => useFeatureFlag('payments_skeleton'), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useFeatureFlags (from useFeatureFlag module)', () => {
  it('returns all flags query result', () => {
    const { result } = renderHook(() => useFeatureFlags(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useToggleFeatureFlag', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useToggleFeatureFlag(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
