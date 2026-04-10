import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/health', () => ({
  recordClinicVisit: vi.fn().mockResolvedValue({}),
  updateClinicVisit: vi.fn().mockResolvedValue({}),
  fetchClinicVisits: vi.fn().mockResolvedValue([]),
  getStudentClinicHistory: vi.fn().mockResolvedValue([]),
  getClinicStatistics: vi.fn().mockResolvedValue({}),
  recordImmunization: vi.fn().mockResolvedValue({}),
  verifyImmunization: vi.fn().mockResolvedValue(undefined),
  fetchImmunizationRecords: vi.fn().mockResolvedValue([]),
  getUpcomingVaccinations: vi.fn().mockResolvedValue([]),
  getImmunizationCoverage: vi.fn().mockResolvedValue({}),
  getStudentHealthProfile: vi.fn().mockResolvedValue({}),
  fetchMedicalRecords: vi.fn().mockResolvedValue([]),
  fetchMedicalRecordByStudent: vi.fn().mockResolvedValue({}),
  createMedicalRecord: vi.fn().mockResolvedValue({}),
  updateMedicalRecord: vi.fn().mockResolvedValue({}),
  deleteMedicalRecord: vi.fn().mockResolvedValue(undefined),
  fetchClinicVisitsForTenant: vi.fn().mockResolvedValue([]),
  createClinicVisitWithTenant: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useClinicVisits,
  useCreateClinicVisit,
} from '@/hooks/queries/useClinicVisits';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useClinicVisits hooks', () => {
  it('useClinicVisits returns result', () => {
    const { result } = renderHook(() => useClinicVisits(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateClinicVisit returns mutation', () => {
    const { result } = renderHook(() => useCreateClinicVisit(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
