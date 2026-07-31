import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockBackendGet } = vi.hoisted(() => ({
  mockBackendGet: vi.fn(),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: mockBackendGet,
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
  beforeEach(() => {
    mockBackendGet.mockReset().mockResolvedValue({ data: [] });
  });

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

  it('maps the platform tenant projection to the fields consumed by tenant management', async () => {
    mockBackendGet.mockResolvedValueOnce({
      data: [{
        id: 'tenant-1',
        name: 'Bright Academy',
        domain: 'bright.example.org',
        status: 'active',
        subscription_tier: 'gold',
        created_at: '2026-01-01T00:00:00.000Z',
      }],
    });

    const { result } = renderHook(() => useTenants(), { wrapper });

    await waitFor(() => {
      expect(result.current.tenants).toEqual([
        expect.objectContaining({
          id: 'tenant-1',
          subdomain: 'bright.example.org',
          custom_domain: 'bright.example.org',
          active: true,
          tier: 'gold',
        }),
      ]);
    });
  });
});
