import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/enrollments', () => ({
  fetchBatchOperations: vi.fn().mockResolvedValue([]),
  createBatchOperation: vi.fn().mockResolvedValue({ id: 'batch-1' }),
  cancelBatchOperation: vi.fn().mockResolvedValue({ id: 'batch-1', status: 'cancelled' }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useBatchOperations } from '@/hooks/useBatchOperations';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBatchOperations', () => {
  it('returns operations, isLoading, and mutation helpers', () => {
    const { result } = renderHook(() => useBatchOperations(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('operations');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createBatchOperation');
    expect(result.current).toHaveProperty('cancelBatchOperation');
  });

  it('createBatchOperation is a function', () => {
    const { result } = renderHook(() => useBatchOperations(), { wrapper });
    expect(typeof result.current.createBatchOperation).toBe('function');
  });

  it('cancelBatchOperation is a function', () => {
    const { result } = renderHook(() => useBatchOperations(), { wrapper });
    expect(typeof result.current.cancelBatchOperation).toBe('function');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useBatchOperations(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});
