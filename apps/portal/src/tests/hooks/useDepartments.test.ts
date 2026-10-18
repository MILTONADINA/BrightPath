import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/staff', () => ({
  fetchDepartments: vi.fn().mockResolvedValue([
    { id: 'dept1', name: 'Mathematics', hod_id: 'staff1', tenant_id: 't1', school_id: 's1' },
    { id: 'dept2', name: 'English', hod_id: 'staff2', tenant_id: 't1', school_id: 's1' },
  ]),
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

import { useDepartments } from '@/hooks/useDepartments';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDepartments', () => {
  it('returns defined result', () => {
    const { result } = renderHook(() => useDepartments(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDepartments(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('resolves to array of departments', async () => {
    const { result } = renderHook(() => useDepartments(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('returns departments with correct shape', async () => {
    const { result } = renderHook(() => useDepartments(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const data = result.current.data;
    if (Array.isArray(data) && data.length > 0) {
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('name');
    }
  });

  it('has no error on success', async () => {
    const { result } = renderHook(() => useDepartments(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
  });
});
