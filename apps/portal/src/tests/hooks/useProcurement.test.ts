import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/api/procurement', () => ({
  fetchProcurementStats: vi.fn().mockResolvedValue({
    totalRequisitions: 0,
    pendingApprovals: 0,
    totalOrders: 0,
    totalSpend: 0,
  }),
  fetchRequisitions: vi.fn().mockResolvedValue([]),
  createRequisition: vi.fn().mockResolvedValue({ id: 'req-1' }),
  updateRequisitionStatus: vi.fn().mockResolvedValue({}),
  fetchPurchaseOrders: vi.fn().mockResolvedValue([]),
  fetchSuppliers: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import * as procApi from '@/lib/api/procurement';
import {
  useProcurementStats,
  useRequisitions,
  useCreateRequisition,
  useUpdateRequisitionStatus,
  usePurchaseOrders,
  useSuppliers,
} from '@/hooks/useProcurement';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useProcurementStats', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useProcurementStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is enabled when tenant_id is available', () => {
    const { result } = renderHook(() => useProcurementStats(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useRequisitions', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useRequisitions(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional limit parameter', () => {
    const { result } = renderHook(() => useRequisitions(10), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useCreateRequisition', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCreateRequisition(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  it('passes tenant, input, and the active school discriminator', async () => {
    const { result } = renderHook(() => useCreateRequisition(), { wrapper });
    const input = {
      clientRequestId: 'req-chairs-1',
      title: 'Classroom Chairs',
      category: 'furniture',
      estimatedCost: '8000.00',
      priority: 'normal' as const,
    };
    await result.current.mutateAsync(input);
    // Regression: the hook MUST pass tenant_id first and the real input second.
    // Before the fix, createRequisition took a single param, so the tenant UUID
    // bound to `input` and every DTO field came out undefined (guaranteed 400).
    expect(procApi.createRequisition).toHaveBeenCalledWith('t1', {
      ...input,
      organizationId: 's1',
    });
  });
});

describe('useUpdateRequisitionStatus', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useUpdateRequisitionStatus(), {
      wrapper,
    });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('usePurchaseOrders', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => usePurchaseOrders(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional limit parameter', () => {
    const { result } = renderHook(() => usePurchaseOrders(5), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useSuppliers', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useSuppliers(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
