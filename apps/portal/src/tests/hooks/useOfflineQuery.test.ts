import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/offline/offlineStorage', () => ({
  offlineStorage: {
    get: vi.fn().mockResolvedValue(null),
    getAll: vi.fn().mockResolvedValue([]),
    set: vi.fn().mockResolvedValue(undefined),
    setMany: vi.fn().mockResolvedValue(undefined),
  },
  STORES: {
    STUDENTS: 'students',
    STAFF: 'staff',
    CLASSES: 'classes',
    GRADES: 'grades',
    ATTENDANCE: 'attendance',
  },
}));

vi.mock('@/lib/offlineMode', () => ({
  isOffline: vi.fn().mockReturnValue(false),
  useIsOnline: vi.fn().mockReturnValue(true),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('idb', () => {
  const mockDb = {
    add: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    put: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  return { openDB: vi.fn().mockResolvedValue(mockDb) };
});

import { useOfflineQuery, useOfflineMutation } from '@/hooks/useOfflineQuery';
import { STORES } from '@/lib/offline/offlineStorage';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useOfflineQuery', () => {
  it('returns query result shape', () => {
    const queryFn = vi.fn().mockResolvedValue([{ id: 'item1' }]);
    const { result } = renderHook(
      () =>
        useOfflineQuery({
          queryKey: ['students', 'list'],
          queryFn,
          storeName: STORES.STUDENTS,
        }),
      { wrapper }
    );
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('isError');
  });

  it('is enabled when profile exists', () => {
    const queryFn = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(
      () =>
        useOfflineQuery({
          queryKey: ['students', 'list'],
          queryFn,
          storeName: STORES.STUDENTS,
        }),
      { wrapper }
    );
    expect(result.current.fetchStatus).not.toBe('idle');
  });

  it('is disabled when enabled=false', () => {
    const queryFn = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(
      () =>
        useOfflineQuery({
          queryKey: ['students', 'list'],
          queryFn,
          storeName: STORES.STUDENTS,
          enabled: false,
        }),
      { wrapper }
    );
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('calls queryFn when online', async () => {
    const queryFn = vi.fn().mockResolvedValue([{ id: 'item1' }]);
    renderHook(
      () =>
        useOfflineQuery({
          queryKey: ['students', 'list'],
          queryFn,
          storeName: STORES.STUDENTS,
        }),
      { wrapper }
    );
    await vi.waitFor(() => {
      expect(queryFn).toHaveBeenCalled();
    });
  });
});

describe('useOfflineMutation', () => {
  it('returns mutate, isPending, error, isOffline', () => {
    const mutationFn = vi.fn().mockResolvedValue({ id: 'result1' });
    const { result } = renderHook(() => useOfflineMutation(mutationFn));
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('isOffline');
  });

  it('isPending is false initially', () => {
    const mutationFn = vi.fn().mockResolvedValue({});
    const { result } = renderHook(() => useOfflineMutation(mutationFn));
    expect(result.current.isPending).toBe(false);
  });

  it('isOffline is false when online', () => {
    const mutationFn = vi.fn().mockResolvedValue({});
    const { result } = renderHook(() => useOfflineMutation(mutationFn));
    expect(result.current.isOffline).toBe(false);
  });

  it('mutate is a function', () => {
    const mutationFn = vi.fn().mockResolvedValue({});
    const { result } = renderHook(() => useOfflineMutation(mutationFn));
    expect(typeof result.current.mutate).toBe('function');
  });
});
