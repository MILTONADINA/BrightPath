import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { authState, mockBackendDelete, mockBackendGet, mockLogAuditEvent, mockRequirePermission } = vi.hoisted(() => ({
  authState: { profile: { id: 'u1', tenant_id: 't1' } as { id: string; tenant_id: string | null } | undefined },
  mockBackendDelete: vi.fn(),
  mockBackendGet: vi.fn(),
  mockLogAuditEvent: vi.fn(),
  mockRequirePermission: vi.fn(),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: mockBackendGet,
    post: vi.fn().mockResolvedValue({ data: { id: 'new-tenant' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 't1' } }),
    delete: mockBackendDelete,
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: mockBackendGet,
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: authState.profile,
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
  logAuditEvent: mockLogAuditEvent,
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: mockRequirePermission,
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
    mockBackendGet.mockReset().mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      },
    });
    mockBackendDelete.mockReset().mockResolvedValue({});
    mockRequirePermission.mockReset().mockResolvedValue(undefined);
    mockLogAuditEvent.mockReset().mockResolvedValue(undefined);
    authState.profile = { id: 'u1', tenant_id: 't1' };
  });

  it('returns tenants, observable read state, and mutation objects', () => {
    const { result } = renderHook(() => useTenants(), { wrapper });
    expect(result.current).toHaveProperty('tenants');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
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
      data: {
        data: [{
          id: 'tenant-1',
          name: 'Bright Academy',
          domain: 'bright.example.org',
          status: 'active',
          subscription_tier: 'gold',
          created_at: '2026-01-01T00:00:00.000Z',
        }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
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

  it('loads every tenant page instead of stopping at the first 100 rows', async () => {
    const tenants = Array.from({ length: 250 }, (_, index) => ({
      id: `tenant-${index + 1}`,
      name: `Tenant ${index + 1}`,
      domain: null,
      status: 'active',
      subscription_tier: 'gold',
      created_at: '2026-01-01T00:00:00.000Z',
    }));
    mockBackendGet
      .mockResolvedValueOnce({
        data: {
          data: tenants.slice(0, 100),
          meta: { limit: 100, hasMore: true, nextCursor: 'tenant-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: tenants.slice(100, 200),
          meta: { limit: 100, hasMore: true, nextCursor: 'tenant-200' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: tenants.slice(200),
          meta: { limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const { result } = renderHook(() => useTenants(), { wrapper });

    await waitFor(() => expect(result.current.tenants).toHaveLength(250));
    expect(result.current.tenants!.length).toBeGreaterThan(100);
    expect(result.current.tenants?.slice(-1)[0]?.id).toBe('tenant-250');
    expect(mockBackendGet).toHaveBeenNthCalledWith(1, '/platform/tenants', {
      params: { limit: 100 },
    });
    expect(mockBackendGet).toHaveBeenNthCalledWith(2, '/platform/tenants', {
      params: { limit: 100, after: 'tenant-100' },
    });
    expect(mockBackendGet).toHaveBeenNthCalledWith(3, '/platform/tenants', {
      params: { limit: 100, after: 'tenant-200' },
    });
  });

  it('allows an authenticated global platform admin with no tenant context to delete a tenant', async () => {
    authState.profile = { id: 'platform-admin', tenant_id: null };
    const { result } = renderHook(() => useTenants(), { wrapper });

    await act(async () => {
      await result.current.deleteTenant.mutateAsync('tenant-9');
    });

    expect(mockRequirePermission).toHaveBeenCalledWith('platform-admin', 'delete', 'tenants', 'tenant-9');
    expect(mockBackendDelete).toHaveBeenCalledWith('/platform/tenants/tenant-9');
    expect(mockLogAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'platform-admin', tenantId: null, entityId: 'tenant-9',
    }));
  });

  it('still rejects deletion without an authenticated profile', async () => {
    authState.profile = undefined;
    const { result } = renderHook(() => useTenants(), { wrapper });

    await expect(result.current.deleteTenant.mutateAsync('tenant-9')).rejects.toThrow('Not authenticated');
    expect(mockRequirePermission).not.toHaveBeenCalled();
    expect(mockBackendDelete).not.toHaveBeenCalled();
  });
});
