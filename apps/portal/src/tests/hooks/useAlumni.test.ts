import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/alumni', () => ({
  getAlumniStatistics: vi.fn().mockResolvedValue({ total: 0 }),
  fetchAlumni: vi.fn().mockResolvedValue([]),
  createAlumni: vi.fn().mockResolvedValue({ id: 'alum1' }),
  fetchAlumniEvents: vi.fn().mockResolvedValue([]),
  createAlumniEvent: vi.fn().mockResolvedValue({ id: 'evt1' }),
  fetchAlumniDonations: vi.fn().mockResolvedValue([]),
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
  useAlumniStats,
  useAlumni,
  useCreateAlumni,
  useAlumniDirectory,
  useAlumniEvents,
  useCreateAlumniEvent,
  useAlumniDonations,
} from '@/hooks/useAlumni';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAlumniStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAlumni', () => {
  it('returns query result without filters', () => {
    const { result } = renderHook(() => useAlumni(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts filter options', () => {
    const { result } = renderHook(
      () => useAlumni({ search: 'Alice', graduationYear: 2020, limit: 10 }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useCreateAlumni', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAlumni(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAlumniDirectory', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniDirectory(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts search term and limit', () => {
    const { result } = renderHook(() => useAlumniDirectory('Bob', 20), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useAlumniEvents', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniEvents(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useCreateAlumniEvent', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAlumniEvent(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useAlumniDonations', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAlumniDonations(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});
