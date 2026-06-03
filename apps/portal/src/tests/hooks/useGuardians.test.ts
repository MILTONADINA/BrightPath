import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api', () => ({
  api: {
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
    tenantId: 't1',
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
