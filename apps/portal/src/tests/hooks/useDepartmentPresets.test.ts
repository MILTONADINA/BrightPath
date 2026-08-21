import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/staff', () => ({
  getSchoolInstitutionLevel: vi.fn().mockResolvedValue('secondary'),
  fetchDepartmentPresets: vi.fn().mockResolvedValue([
    { id: 'p1', name: 'Science Department', level: 'secondary' },
    { id: 'p2', name: 'Arts Department', level: 'secondary' },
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

import { useDepartmentPresets } from '@/hooks/useDepartmentPresets';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDepartmentPresets', () => {
  it('returns defined result', () => {
    const { result } = renderHook(() => useDepartmentPresets(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('has isLoading boolean', () => {
    const { result } = renderHook(() => useDepartmentPresets(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('resolves presets array', async () => {
    const { result } = renderHook(() => useDepartmentPresets(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('returns presets with correct shape', async () => {
    const { result } = renderHook(() => useDepartmentPresets(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const data = result.current.data;
    expect(data).toBeDefined();
    if (Array.isArray(data) && data.length > 0) {
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('name');
    }
  });

  it('has no error on successful fetch', async () => {
    const { result } = renderHook(() => useDepartmentPresets(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
  });
});
