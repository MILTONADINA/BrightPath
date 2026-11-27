import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { createHouseMock, awardHousePointsMock, toastErrorMock } = vi.hoisted(() => ({
  createHouseMock: vi.fn().mockResolvedValue({}),
  awardHousePointsMock: vi.fn().mockResolvedValue({}),
  toastErrorMock: vi.fn(),
}));

vi.mock('@/lib/api/behavior', () => ({
  createHouse: createHouseMock,
  fetchHouses: vi.fn().mockResolvedValue([]),
  awardHousePoints: awardHousePointsMock,
  getHousePointsLeaderboard: vi.fn().mockResolvedValue([]),
  createBehaviorIncident: vi.fn().mockResolvedValue({}),
  updateIncidentStatus: vi.fn().mockResolvedValue({}),
  fetchBehaviorIncidents: vi.fn().mockResolvedValue([]),
  createDisciplineAction: vi.fn().mockResolvedValue({}),
  completeDisciplineAction: vi.fn().mockResolvedValue({}),
  getStudentBehaviorSummary: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/lib/api/exams', () => ({
  createExamSession: vi.fn().mockResolvedValue({}),
  updateExamSession: vi.fn().mockResolvedValue({}),
  publishExamSession: vi.fn().mockResolvedValue({}),
  fetchExamSessions: vi.fn().mockResolvedValue([]),
  createExamTimetableEntry: vi.fn().mockResolvedValue({}),
  fetchExamTimetable: vi.fn().mockResolvedValue([]),
  generateExamSeating: vi.fn().mockResolvedValue([]),
  fetchExamSeating: vi.fn().mockResolvedValue([]),
  getStudentExamSeating: vi.fn().mockResolvedValue([]),
  assignInvigilator: vi.fn().mockResolvedValue({}),
  fetchInvigilatorAssignments: vi.fn().mockResolvedValue([]),
  getStaffInvigilationSchedule: vi.fn().mockResolvedValue([]),
  getExamStatistics: vi.fn().mockResolvedValue({}),
}));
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
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: 'org-1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: toastErrorMock } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useHouses,
  useHouseLeaderboard,
  useBehaviorIncidents,
  useStudentBehaviorSummary,
  useCreateHouse,
  useAwardHousePoints,
  useExamSessions,
  useExamTimetable,
  useExamSeating,
  useStudentExamSeating,
  useInvigilatorAssignments,
  useStaffInvigilationSchedule,
  useExamStatistics,
  useCreateExamSession,
  useClinicVisits,
  useStudentClinicHistory,
  useClinicStatistics,
  useImmunizationRecords,
  useUpcomingVaccinations,
  useImmunizationCoverage,
  useStudentHealthProfile,
  useRecordClinicVisit,
} from '@/hooks/queries/useAdvancedFeatures';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAdvancedFeatures hooks', () => {
  beforeEach(() => {
    toastErrorMock.mockClear();
  });

  it('useHouses returns result', () => {
    const { result } = renderHook(() => useHouses(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useHouseLeaderboard returns result', () => {
    const { result } = renderHook(() => useHouseLeaderboard(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useBehaviorIncidents returns result', () => {
    const { result } = renderHook(() => useBehaviorIncidents(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useStudentBehaviorSummary returns result', () => {
    const { result } = renderHook(() => useStudentBehaviorSummary('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateHouse returns mutation', () => {
    const { result } = renderHook(() => useCreateHouse(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateHouse makes a rejected house write visible to every caller', async () => {
    createHouseMock.mockRejectedValueOnce(new Error('House service unavailable'));
    const { result } = renderHook(() => useCreateHouse(), { wrapper });

    await expect(result.current.mutateAsync({ name: 'Red House' })).rejects.toThrow('House service unavailable');
    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith('House service unavailable'));
  });
  it('useAwardHousePoints makes a rejected points write visible to the dialog', async () => {
    awardHousePointsMock.mockRejectedValueOnce(new Error('Points service unavailable'));
    const { result } = renderHook(() => useAwardHousePoints(), { wrapper });

    await expect(result.current.mutateAsync({
      house_id: 'h1',
      points: 10,
      reason: 'Service',
      category: 'service',
      awarded_by: 'u1',
    })).rejects.toThrow('Points service unavailable');
    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith('Points service unavailable'));
  });
  it('useExamSessions returns result', () => {
    const { result } = renderHook(() => useExamSessions(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useExamTimetable returns result', () => {
    const { result } = renderHook(() => useExamTimetable('sess1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useExamSeating returns result', () => {
    const { result } = renderHook(() => useExamSeating('entry1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useStudentExamSeating returns result', () => {
    const { result } = renderHook(() => useStudentExamSeating('s1', 'sess1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useInvigilatorAssignments returns result', () => {
    const { result } = renderHook(() => useInvigilatorAssignments('entry1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useStaffInvigilationSchedule returns result', () => {
    const { result } = renderHook(() => useStaffInvigilationSchedule('staff1', 'sess1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useExamStatistics returns result', () => {
    const { result } = renderHook(() => useExamStatistics('sess1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateExamSession returns mutation', () => {
    const { result } = renderHook(() => useCreateExamSession(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useClinicVisits returns result', () => {
    const { result } = renderHook(() => useClinicVisits(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useStudentClinicHistory returns result', () => {
    const { result } = renderHook(() => useStudentClinicHistory('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useClinicStatistics returns result', () => {
    const { result } = renderHook(() => useClinicStatistics(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useImmunizationRecords returns result', () => {
    const { result } = renderHook(() => useImmunizationRecords('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpcomingVaccinations returns result', () => {
    const { result } = renderHook(() => useUpcomingVaccinations(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useImmunizationCoverage returns result', () => {
    const { result } = renderHook(() => useImmunizationCoverage(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useStudentHealthProfile returns result', () => {
    const { result } = renderHook(() => useStudentHealthProfile('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRecordClinicVisit returns mutation', () => {
    const { result } = renderHook(() => useRecordClinicVisit(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
