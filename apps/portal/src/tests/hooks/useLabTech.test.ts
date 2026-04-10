import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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
});

describe('useLabMaintenance', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLabMaintenance(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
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
});

describe('useCompleteLabMaintenance', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCompleteLabMaintenance(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
