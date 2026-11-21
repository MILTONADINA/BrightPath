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

vi.mock('@/lib/api/tenant', () => ({
  fetchCurrentTransferRequest: vi.fn().mockResolvedValue(null),
  createTransferRequest: vi.fn().mockResolvedValue({ id: 'req-1' }),
  cancelTransferRequest: vi.fn().mockResolvedValue(undefined),
  decidePrincipalTransfer: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/api/platform', () => ({
  fetchTransferRequests: vi.fn().mockResolvedValue([]),
  reviewTransferRequest: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  useCurrentTransferRequest,
  usePendingTransferRequests,
  useCreateTransferRequest,
  useCancelTransferRequest,
  useDecideTransferRequest,
} from '@/hooks/usePrincipalTransfer';
import { reviewTransferRequest } from '@/lib/api/platform';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCurrentTransferRequest', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useCurrentTransferRequest(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is enabled when profile.tenant_id is available', () => {
    const { result } = renderHook(() => useCurrentTransferRequest(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('usePendingTransferRequests', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => usePendingTransferRequests(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateTransferRequest', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCreateTransferRequest(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCancelTransferRequest', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCancelTransferRequest(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDecideTransferRequest', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useDecideTransferRequest(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  // Routes through the PLATFORM review endpoint (the tenant `decide` endpoint is
  // ADMIN/PRINCIPAL/OWNER-gated, so a platform_admin/vendor reviewer got 403).
  // The decision string maps to the { action: 'approve' | 'reject' } payload.
  it('reviews via the platform endpoint with the mapped action (APPROVED→approve, REJECTED→reject)', async () => {
    vi.mocked(reviewTransferRequest).mockClear();
    const { result } = renderHook(() => useDecideTransferRequest(), { wrapper });

    await result.current.mutateAsync({ requestId: 'r-approve', tenantId: 'tenant-owner-1', decision: 'APPROVED' });
    await result.current.mutateAsync({ requestId: 'r-deny', tenantId: 'tenant-owner-2', decision: 'REJECTED' });

    expect(reviewTransferRequest).toHaveBeenNthCalledWith(1, 'r-approve', {
      tenant_id: 'tenant-owner-1',
      action: 'approve',
      reason: undefined,
    });
    expect(reviewTransferRequest).toHaveBeenNthCalledWith(2, 'r-deny', {
      tenant_id: 'tenant-owner-2',
      action: 'reject',
      reason: undefined,
    });
  });

  // The platform reviewer's own profile is tenantless; the tenant that must be
  // named back is the one on the request row being reviewed, or the backend
  // answers 404 rather than reviewing the request.
  it('sends the tenant of the addressed request row, not the reviewer tenant', async () => {
    vi.mocked(reviewTransferRequest).mockClear();
    const { result } = renderHook(() => useDecideTransferRequest(), { wrapper });

    await result.current.mutateAsync({
      requestId: 'row-request',
      tenantId: 'row-tenant-9',
      decision: 'APPROVED',
      notes: 'verified',
    });

    expect(reviewTransferRequest).toHaveBeenCalledWith('row-request', {
      tenant_id: 'row-tenant-9',
      action: 'approve',
      reason: 'verified',
    });
    expect(reviewTransferRequest).not.toHaveBeenCalledWith(
      'row-request',
      expect.objectContaining({ tenant_id: 't1' }),
    );
  });
});
