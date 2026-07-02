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
import { decidePrincipalTransfer } from '@/lib/api/tenant';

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

  // Regression: the decision string must be converted to the boolean `approved`
  // the backend DecideTransferDto expects. Passing the raw "APPROVED"/"REJECTED"
  // string 400s @IsBoolean (both buttons dead), and "REJECTED" being truthy would
  // wrongly APPROVE a denial if validation ever coerced.
  it('converts decision to a boolean approved flag (APPROVED→true, REJECTED→false)', async () => {
    vi.mocked(decidePrincipalTransfer).mockClear();
    const { result } = renderHook(() => useDecideTransferRequest(), { wrapper });

    await result.current.mutateAsync({ requestId: 'r-approve', decision: 'APPROVED' });
    await result.current.mutateAsync({ requestId: 'r-deny', decision: 'REJECTED' });

    expect(decidePrincipalTransfer).toHaveBeenNthCalledWith(1, 'r-approve', true, undefined);
    expect(decidePrincipalTransfer).toHaveBeenNthCalledWith(2, 'r-deny', false, undefined);
    // never the raw string in the boolean slot
    expect(vi.mocked(decidePrincipalTransfer).mock.calls.every((c) => typeof c[1] === 'boolean')).toBe(true);
  });
});
