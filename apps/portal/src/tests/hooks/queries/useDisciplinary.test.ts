import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/disciplinary', () => ({
  fetchDisciplinaryIncidents: vi.fn().mockResolvedValue([]),
  fetchIncidentsWithFilters: vi.fn().mockResolvedValue([]),
  fetchIncidentById: vi.fn().mockResolvedValue({}),
  createIncident: vi.fn().mockResolvedValue({}),
  createIncidentWithTenant: vi.fn().mockResolvedValue({}),
  updateIncident: vi.fn().mockResolvedValue({}),
  updateIncidentById: vi.fn().mockResolvedValue({}),
  resolveIncident: vi.fn().mockResolvedValue({}),
  markParentNotified: vi.fn().mockResolvedValue({}),
  deleteIncident: vi.fn().mockResolvedValue(undefined),
  addDisciplinaryAction: vi.fn().mockResolvedValue({}),
  updateAction: vi.fn().mockResolvedValue({}),
  completeAction: vi.fn().mockResolvedValue({}),
  fetchHearings: vi.fn().mockResolvedValue([]),
  scheduleHearing: vi.fn().mockResolvedValue({}),
  updateHearing: vi.fn().mockResolvedValue({}),
  recordHearingOutcome: vi.fn().mockResolvedValue({}),
  fetchSanctions: vi.fn().mockResolvedValue([]),
  createSanction: vi.fn().mockResolvedValue({}),
  updateSanction: vi.fn().mockResolvedValue({}),
  completeSanction: vi.fn().mockResolvedValue({}),
  createCounselingSession: vi.fn().mockResolvedValue({}),
  fetchCounselingSessions: vi.fn().mockResolvedValue([]),
  updateCounselingSession: vi.fn().mockResolvedValue({}),
  getDisciplinaryStats: vi.fn().mockResolvedValue({}),
  getStudentBehaviorSummary: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useDisciplinaryIncidents,
  useIncident,
  useDisciplinaryStats,
  useCreateIncident,
  useUpdateIncident,
  useResolveIncident,
  useAddDisciplinaryAction,
  useMarkParentNotified,
} from '@/hooks/queries/useDisciplinary';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDisciplinary hooks', () => {
  it('useDisciplinaryIncidents returns result', () => {
    const { result } = renderHook(() => useDisciplinaryIncidents(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useIncident returns result', () => {
    const { result } = renderHook(() => useIncident('i1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDisciplinaryStats returns result', () => {
    const { result } = renderHook(() => useDisciplinaryStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateIncident returns mutation', () => {
    const { result } = renderHook(() => useCreateIncident(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateIncident returns mutation', () => {
    const { result } = renderHook(() => useUpdateIncident(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useResolveIncident returns mutation', () => {
    const { result } = renderHook(() => useResolveIncident(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAddDisciplinaryAction returns mutation', () => {
    const { result } = renderHook(() => useAddDisciplinaryAction(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useMarkParentNotified returns mutation', () => {
    const { result } = renderHook(() => useMarkParentNotified(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
