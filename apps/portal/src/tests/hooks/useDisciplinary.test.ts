import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as disciplinaryApi from '@/lib/api/disciplinary';

vi.mock('@/lib/api/disciplinary', () => ({
  fetchIncidentsWithFilters: vi.fn().mockResolvedValue([
    { id: 'inc1', incident_type: 'bullying', student_id: 'stu1', tenant_id: 't1' },
  ]),
  createIncidentWithTenant: vi.fn().mockResolvedValue({ id: 'inc2', incident_type: 'tardiness' }),
  updateIncidentById: vi.fn().mockResolvedValue({ id: 'inc1', incident_type: 'bullying', status: 'resolved' }),
  fetchHearings: vi.fn().mockResolvedValue([{ id: 'h1', incident_id: 'inc1', scheduled_at: '2026-04-10' }]),
  fetchSanctions: vi.fn().mockResolvedValue([{ id: 'san1', type: 'suspension', active: true }]),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: { totalIncidents: 5, activeSanctions: 2, totalSanctions: 7, pendingHearings: 1 },
    }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
  useIncidents,
  useCreateIncident,
  useUpdateIncident,
  useHearings,
  useSanctions,
  useDisciplinaryStats,
} from '@/hooks/useDisciplinary';
import { backendApi } from '@/lib/backend-api';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDisciplinary', () => {
  it('useIncidents returns defined result', () => {
    const { result } = renderHook(() => useIncidents(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useIncidents resolves to array', async () => {
    const { result } = renderHook(() => useIncidents(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useCreateIncident returns mutate function', () => {
    const { result } = renderHook(() => useCreateIncident(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useCreateIncident executes mutation', async () => {
    const { result } = renderHook(() => useCreateIncident(), { wrapper });
    await act(async () => {
      result.current.mutate({ incident_type: 'tardiness', student_id: 'stu1' });
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });

  it('useUpdateIncident returns mutate function', () => {
    const { result } = renderHook(() => useUpdateIncident(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useHearings resolves to array', async () => {
    const { result } = renderHook(() => useHearings(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useSanctions resolves to array', async () => {
    const { result } = renderHook(() => useSanctions(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  // R25-SWEEP regression: the disciplinary list fetchers derive tenant from the
  // JWT and take `filters` as their first arg. The previous calls passed
  // (tenant_id, filters), so the tenant UUID became `filters` (which axios spread
  // as a garbage query param) and the real filters were silently dropped.
  it('useIncidents passes filters as the first arg (never tenant_id leading)', async () => {
    vi.mocked(disciplinaryApi.fetchIncidentsWithFilters).mockClear();
    const filters = { studentId: 'stu1', status: 'open' };
    renderHook(() => useIncidents(filters), { wrapper });
    await waitFor(() => expect(disciplinaryApi.fetchIncidentsWithFilters).toHaveBeenCalled());
    expect(disciplinaryApi.fetchIncidentsWithFilters).toHaveBeenCalledWith(filters);
    expect(disciplinaryApi.fetchIncidentsWithFilters).not.toHaveBeenCalledWith('t1', filters);
  });

  it('useHearings passes filters as the first arg (never tenant_id leading)', async () => {
    vi.mocked(disciplinaryApi.fetchHearings).mockClear();
    const filters = { status: 'scheduled' };
    renderHook(() => useHearings(filters), { wrapper });
    await waitFor(() => expect(disciplinaryApi.fetchHearings).toHaveBeenCalled());
    expect(disciplinaryApi.fetchHearings).toHaveBeenCalledWith(filters);
    expect(disciplinaryApi.fetchHearings).not.toHaveBeenCalledWith('t1', filters);
  });

  it('useSanctions passes filters as the first arg (never tenant_id leading)', async () => {
    vi.mocked(disciplinaryApi.fetchSanctions).mockClear();
    const filters = { active: true };
    renderHook(() => useSanctions(filters), { wrapper });
    await waitFor(() => expect(disciplinaryApi.fetchSanctions).toHaveBeenCalled());
    expect(disciplinaryApi.fetchSanctions).toHaveBeenCalledWith(filters);
    expect(disciplinaryApi.fetchSanctions).not.toHaveBeenCalledWith('t1', filters);
  });

  it('useDisciplinaryStats returns defined result', () => {
    const { result } = renderHook(() => useDisciplinaryStats(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDisciplinaryStats resolves stats', async () => {
    const { result } = renderHook(() => useDisciplinaryStats(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  // INV-TRUTH-001: a rejected read must not resolve to a zero-filled object.
  it('useDisciplinaryStats exposes a backend failure with no fabricated data', async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('disciplinary stats outage'));
    const { result } = renderHook(() => useDisciplinaryStats(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'disciplinary stats outage' }));
  });
});
