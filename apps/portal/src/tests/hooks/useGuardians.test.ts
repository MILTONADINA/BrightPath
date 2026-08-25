import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';

// R73: the hooks call backendApi (the axios instance whose interceptor
// auto-unwraps the {success,data} envelope), NOT the resource-namespace `api`
// object (which has no .get/.post and threw "api.get is not a function").
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'g1' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'g1' } }),
    delete: vi.fn().mockResolvedValue({}),
  },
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useGuardians,
  useGuardian,
  useGuardiansByStudent,
  useCreateGuardian,
  useUpdateGuardian,
  useDeleteGuardian,
  useLinkGuardianToStudent,
  useUnlinkGuardianFromStudent,
} from '@/hooks/useGuardians';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGuardians', () => {
  it('useGuardians returns query result', () => {
    const { result } = renderHook(() => useGuardians(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.data).toBeUndefined();
  });

  // R73: the list path must call backendApi.get and return the unwrapped array
  // (the interceptor already strips the {success,data} envelope).
  it('useGuardians calls backendApi.get and returns the unwrapped array', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: [{ id: 'g1', first_name: 'Ada', last_name: 'Lovelace' }],
    });
    const { result } = renderHook(() => useGuardians('org-1'), { wrapper });
    await waitFor(() => expect(result.current.data?.length).toBe(1));
    expect(backendApi.get).toHaveBeenLastCalledWith('/guardians', {
      params: { organizationId: 'org-1', limit: 100, after: undefined },
    });
    expect(result.current.data?.[0].id).toBe('g1');
  });

  // R73: defensively tolerate a still-wrapped {data:[...]} payload.
  it('useGuardians unwraps a wrapped {data:[...]} payload', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: { data: [{ id: 'g2' }] },
    });
    const { result } = renderHook(() => useGuardians(), { wrapper });
    await waitFor(() => expect(result.current.data?.length).toBe(1));
    expect(result.current.data?.[0].id).toBe('g2');
  });

  // R73: create path must POST via backendApi and return the unwrapped entity.
  it('useCreateGuardian POSTs via backendApi and returns the unwrapped entity', async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: { id: 'g9', first_name: 'Grace' } });
    const { result } = renderHook(() => useCreateGuardian(), { wrapper });
    const created = await result.current.mutateAsync({
      first_name: 'Grace',
      last_name: 'Hopper',
      phone_primary: '+254700000000',
    });
    expect(backendApi.post).toHaveBeenCalledWith('/guardians', expect.objectContaining({ first_name: 'Grace' }));
    expect((created as { id: string }).id).toBe('g9');
  });

  it('useGuardian returns query result for given id', () => {
    const { result } = renderHook(() => useGuardian('g1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useGuardiansByStudent returns query result', () => {
    const { result } = renderHook(() => useGuardiansByStudent('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCreateGuardian returns a mutation', () => {
    const { result } = renderHook(() => useCreateGuardian(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useUpdateGuardian returns a mutation', () => {
    const { result } = renderHook(() => useUpdateGuardian(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useDeleteGuardian returns a mutation', () => {
    const { result } = renderHook(() => useDeleteGuardian(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useLinkGuardianToStudent returns a mutation', () => {
    const { result } = renderHook(() => useLinkGuardianToStudent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useUnlinkGuardianFromStudent returns a mutation', () => {
    const { result } = renderHook(() => useUnlinkGuardianFromStudent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
