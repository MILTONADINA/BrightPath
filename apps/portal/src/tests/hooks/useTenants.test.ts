import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'new-tenant' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 't1' } }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: vi.fn((err: unknown) => (err instanceof Error ? err.message : 'Unknown error')),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useTenants } from '@/hooks/useTenants';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTenants', () => {
  it('returns tenants, isLoading and mutation objects', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(result.current).toHaveProperty('tenants');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createTenant');
    expect(result.current).toHaveProperty('updateTenant');
    expect(result.current).toHaveProperty('deleteTenant');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('createTenant has mutate and isPending', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(result.current.createTenant).toHaveProperty('mutate');
    expect(result.current.createTenant).toHaveProperty('isPending');
  });

  it('updateTenant has mutate and isPending', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(result.current.updateTenant).toHaveProperty('mutate');
    expect(result.current.updateTenant).toHaveProperty('isPending');
  });

  it('deleteTenant has mutate and isPending', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(result.current.deleteTenant).toHaveProperty('mutate');
    expect(result.current.deleteTenant).toHaveProperty('isPending');
  });

  it('mutations start with isPending false', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(result.current.createTenant.isPending).toBe(false);
    expect(result.current.updateTenant.isPending).toBe(false);
    expect(result.current.deleteTenant.isPending).toBe(false);
  });
});
