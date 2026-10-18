import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/stores', () => ({
  fetchStoresStats: vi.fn().mockResolvedValue({ total_items: 0 }),
  fetchStoreItems: vi.fn().mockResolvedValue({ items: [], meta: { page: 1, limit: 50, total: 0, hasMore: false } }),
  fetchAllStoreItemsForReport: vi.fn().mockResolvedValue([]),
  fetchStoreItem: vi.fn().mockResolvedValue({ id: 'item1' }),
  fetchStoreTransactions: vi.fn().mockResolvedValue([]),
  adjustStock: vi.fn().mockResolvedValue({ id: 'tx1' }),
  fetchStoreRequisitions: vi.fn().mockResolvedValue([]),
  processRequisition: vi.fn().mockResolvedValue({ id: 'req1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import {
  useStoresStats,
  useStoreItems,
  useStoreItem,
  useStoreTransactions,
  useAdjustStock,
  useStoreRequisitions,
  useProcessRequisition,
} from '@/hooks/useStores';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStoresStats', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useStoresStats(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useStoreItems', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStoreItems(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts searchTerm and limit', () => {
    const { result } = renderHook(() => useStoreItems('pen', 10), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useStoreItem', () => {
  it('returns query result for a given itemId', () => {
    const { result } = renderHook(() => useStoreItem('item1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when no itemId provided', () => {
    const { result } = renderHook(() => useStoreItem(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useStoreTransactions', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStoreTransactions(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAdjustStock', () => {
  it('returns mutation object with mutate function', () => {
    const { result } = renderHook(() => useAdjustStock(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useStoreRequisitions', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStoreRequisitions(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts status filter', () => {
    const { result } = renderHook(() => useStoreRequisitions('approved'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useProcessRequisition', () => {
  it('returns mutation object with mutate function', () => {
    const { result } = renderHook(() => useProcessRequisition(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
