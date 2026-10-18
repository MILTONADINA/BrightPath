import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/staff', () => ({
  fetchUserDelegations: vi.fn().mockResolvedValue([
    { id: 'd1', permission: 'manage_grades', staff_id: 'u1' },
  ]),
}));

vi.mock('@/lib/api/hod', () => ({
  fetchHodDepartmentId: vi.fn().mockResolvedValue('dept1'),
  fetchDelegationsWithProfiles: vi.fn().mockResolvedValue([
    { id: 'd1', profile: { full_name: 'Jane Doe' } },
  ]),
  revokeDelegationById: vi.fn().mockResolvedValue({ success: true }),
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import {
  useDepartmentDelegations,
  useHodDepartment,
  useDelegationsWithProfiles,
  useRevokeDelegation,
} from '@/hooks/useDepartmentDelegations';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDepartmentDelegations', () => {
  it('useDepartmentDelegations returns defined result', () => {
    const { result } = renderHook(() => useDepartmentDelegations('dept1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDepartmentDelegations has hasDelegatedPermission function', () => {
    const { result } = renderHook(() => useDepartmentDelegations('dept1'), { wrapper });
    expect(typeof result.current.hasDelegatedPermission).toBe('function');
  });

  it('useDepartmentDelegations has hasAnyDelegatedPermission function', () => {
    const { result } = renderHook(() => useDepartmentDelegations('dept1'), { wrapper });
    expect(typeof result.current.hasAnyDelegatedPermission).toBe('function');
  });

  it('useDepartmentDelegations resolves delegations array', async () => {
    const { result } = renderHook(() => useDepartmentDelegations('dept1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.delegations)).toBe(true);
  });

  it('useHodDepartment returns defined result', () => {
    const { result } = renderHook(() => useHodDepartment(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDelegationsWithProfiles fetches with departmentId', async () => {
    const { result } = renderHook(() => useDelegationsWithProfiles('dept1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  it('useRevokeDelegation returns mutate function', () => {
    const { result } = renderHook(() => useRevokeDelegation(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useRevokeDelegation executes mutation', async () => {
    const { result } = renderHook(() => useRevokeDelegation(), { wrapper });
    await act(async () => {
      result.current.mutate('d1');
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });
});
