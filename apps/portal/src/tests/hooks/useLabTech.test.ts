import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as labApi from '@/lib/api/labTech';

vi.mock('@/lib/api/labTech', () => ({
  fetchLabStats: vi.fn().mockResolvedValue({ totalEquipment: 10, available: 8, underMaintenance: 2 }),
  fetchLabEquipment: vi.fn().mockResolvedValue([]),
  fetchLabMaintenance: vi.fn().mockResolvedValue([]),
  fetchLabChemicals: vi.fn().mockResolvedValue([]),
  updateEquipmentStatus: vi.fn().mockResolvedValue({ id: 'eq1', status: 'available' }),
  createLabMaintenance: vi.fn().mockResolvedValue({ id: 'maint1' }),
  completeLabMaintenance: vi.fn().mockResolvedValue({ id: 'maint1', completed: true }),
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

import {
  useLabStats,
  useLabEquipment,
  useLabMaintenance,
  useLabChemicals,
  useUpdateEquipmentStatus,
  useScheduleLabMaintenance,
  useCompleteLabMaintenance,
} from '@/hooks/useLabTech';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useLabStats', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useLabStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useLabEquipment', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLabEquipment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts searchTerm and limit params', () => {
    const { result } = renderHook(() => useLabEquipment('microscope', 10), { wrapper });
    expect(result.current).toBeDefined();
  });

  // R25-SWEEP regression: fetchLabEquipment(searchTerm?, limit?) derives tenant
  // from the JWT. The previous call passed (tenant_id, searchTerm, limit) so the
  // tenant UUID became the search term (→ 0 rows). searchTerm/limit MUST lead.
  it('calls fetchLabEquipment with searchTerm/limit (never tenant_id leading)', async () => {
    vi.mocked(labApi.fetchLabEquipment).mockClear();
    renderHook(() => useLabEquipment('microscope', 10), { wrapper });
    await waitFor(() => expect(labApi.fetchLabEquipment).toHaveBeenCalled());
    expect(labApi.fetchLabEquipment).toHaveBeenCalledWith('microscope', 10);
    expect(labApi.fetchLabEquipment).not.toHaveBeenCalledWith('t1', 'microscope', 10);
  });
});

describe('useLabMaintenance', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLabMaintenance(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  // R25-SWEEP regression: fetchLabMaintenance(limit?) derives tenant from the JWT.
  // The previous call passed (tenant_id, limit) so the tenant UUID became `limit`.
  it('calls fetchLabMaintenance with limit only (never tenant_id leading)', async () => {
    vi.mocked(labApi.fetchLabMaintenance).mockClear();
    renderHook(() => useLabMaintenance(25), { wrapper });
    await waitFor(() => expect(labApi.fetchLabMaintenance).toHaveBeenCalled());
    expect(labApi.fetchLabMaintenance).toHaveBeenCalledWith(25);
    expect(labApi.fetchLabMaintenance).not.toHaveBeenCalledWith('t1', 25);
  });
});

describe('useLabChemicals', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLabChemicals(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useUpdateEquipmentStatus', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useUpdateEquipmentStatus(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useScheduleLabMaintenance', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useScheduleLabMaintenance(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  // R25-SWEEP regression: createLabMaintenance(input) derives tenant from the JWT.
  // The previous call passed (tenant_id, input) so the UUID became the request body
  // and the real maintenance input was dropped. `input` MUST be the only arg.
  it('calls createLabMaintenance with the input only (never tenant_id leading)', async () => {
    vi.mocked(labApi.createLabMaintenance).mockClear();
    const input = {
      equipmentId: 'eq1',
      type: 'calibration',
      description: 'Annual',
      scheduledDate: '2026-07-01',
    };
    const { result } = renderHook(() => useScheduleLabMaintenance(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(input);
    });
    expect(labApi.createLabMaintenance).toHaveBeenCalledWith(input);
    expect(labApi.createLabMaintenance).not.toHaveBeenCalledWith('t1', input);
  });
});

describe('useCompleteLabMaintenance', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCompleteLabMaintenance(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
