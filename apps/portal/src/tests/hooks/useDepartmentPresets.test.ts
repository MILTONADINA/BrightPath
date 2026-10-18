import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const staffFx = vi.hoisted(() => ({
  getSchoolInstitutionLevel: vi.fn(),
  fetchDepartmentPresets: vi.fn(),
}));

const presetRows = [
    { id: 'p1', name: 'Science Department', level: 'secondary' },
    { id: 'p2', name: 'Arts Department', level: 'secondary' },
];

vi.mock('@/lib/api/staff', () => ({
  getSchoolInstitutionLevel: staffFx.getSchoolInstitutionLevel,
  fetchDepartmentPresets: staffFx.fetchDepartmentPresets,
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
  beforeEach(() => {
    vi.clearAllMocks();
    staffFx.getSchoolInstitutionLevel.mockResolvedValue('secondary');
    staffFx.fetchDepartmentPresets.mockResolvedValue(presetRows);
  });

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

  it('INV-TRUTH-001: exposes an institution-level read rejection as an error, not empty presets', async () => {
    staffFx.getSchoolInstitutionLevel.mockRejectedValueOnce(new Error('school unavailable'));
    const { result } = renderHook(() => useDepartmentPresets(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'school unavailable' }));
    expect(staffFx.fetchDepartmentPresets).not.toHaveBeenCalled();
  });
});
