/**
 * Tests for useMedicalRecords hooks (hooks/queries/useMedicalRecords.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/health', () => ({
  fetchClinicVisits: vi.fn().mockResolvedValue([{ id: 'cv1', student_id: 's1' }]),
  getStudentClinicHistory: vi.fn().mockResolvedValue([{ id: 'cv1' }]),
  getClinicStatistics: vi.fn().mockResolvedValue({ total: 20, thisMonth: 5 }),
  fetchImmunizationRecords: vi.fn().mockResolvedValue([{ id: 'imm1', vaccine_name: 'BCG' }]),
  getUpcomingVaccinations: vi.fn().mockResolvedValue([{ id: 'imm2' }]),
  getImmunizationCoverage: vi.fn().mockResolvedValue({ coverage: 0.85 }),
  getStudentHealthProfile: vi.fn().mockResolvedValue({ studentId: 's1', bloodGroup: 'A+' }),
  recordClinicVisit: vi.fn().mockResolvedValue({ id: 'cv1' }),
  updateClinicVisit: vi.fn().mockResolvedValue({ id: 'cv1', updated: true }),
  recordImmunization: vi.fn().mockResolvedValue({ id: 'imm1', vaccine_name: 'BCG' }),
  verifyImmunization: vi.fn().mockResolvedValue({ id: 'imm1', verified: true }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useClinicVisits,
  useStudentClinicHistory,
  useClinicStatistics,
  useImmunizationRecords,
  useUpcomingVaccinations,
  useImmunizationCoverage,
  useStudentHealthProfile,
  useRecordClinicVisit,
  useUpdateClinicVisit,
  useRecordImmunization,
  useVerifyImmunization,
} from '@/hooks/queries/useMedicalRecords';

import * as healthApi from '@/lib/api/health';

describe('useMedicalRecords hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useClinicVisits', () => {
    it('fetches clinic visits', async () => {
      const { result } = renderHook(() => useClinicVisits(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'cv1', student_id: 's1' }]);
      expect(healthApi.fetchClinicVisits).toHaveBeenCalledWith({});
    });

    it('fetches clinic visits with filters', async () => {
      const { result } = renderHook(() => useClinicVisits({ studentId: 's1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(healthApi.fetchClinicVisits).toHaveBeenCalledWith({ studentId: 's1' });
    });
  });

  describe('useStudentClinicHistory', () => {
    it('fetches clinic history for a student', async () => {
      const { result } = renderHook(() => useStudentClinicHistory('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(healthApi.getStudentClinicHistory).toHaveBeenCalledWith('s1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentClinicHistory(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useClinicStatistics', () => {
    it('fetches clinic statistics', async () => {
      const { result } = renderHook(() => useClinicStatistics(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 20, thisMonth: 5 });
    });
  });

  describe('useImmunizationRecords', () => {
    it('fetches immunization records for a student', async () => {
      const { result } = renderHook(() => useImmunizationRecords('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'imm1', vaccine_name: 'BCG' }]);
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useImmunizationRecords(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useUpcomingVaccinations', () => {
    it('fetches upcoming vaccinations', async () => {
      const { result } = renderHook(() => useUpcomingVaccinations(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(healthApi.getUpcomingVaccinations).toHaveBeenCalledWith(30);
    });

    it('fetches with custom days ahead', async () => {
      const { result } = renderHook(() => useUpcomingVaccinations(14), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(healthApi.getUpcomingVaccinations).toHaveBeenCalledWith(14);
    });
  });

  describe('useImmunizationCoverage', () => {
    it('fetches immunization coverage', async () => {
      const { result } = renderHook(() => useImmunizationCoverage(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ coverage: 0.85 });
    });
  });

  describe('useStudentHealthProfile', () => {
    it('fetches student health profile', async () => {
      const { result } = renderHook(() => useStudentHealthProfile('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ studentId: 's1', bloodGroup: 'A+' });
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentHealthProfile(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useRecordClinicVisit', () => {
    it('records a clinic visit', async () => {
      const { result } = renderHook(() => useRecordClinicVisit(), { wrapper });
      await act(async () => {
        result.current.mutate({ student_id: 's1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(healthApi.recordClinicVisit).toHaveBeenCalled();
    });
  });

  describe('useUpdateClinicVisit', () => {
    it('updates a clinic visit', async () => {
      const { result } = renderHook(() => useUpdateClinicVisit(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'cv1', data: { diagnosis: 'Flu' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(healthApi.updateClinicVisit).toHaveBeenCalledWith('cv1', { diagnosis: 'Flu' });
    });
  });

  describe('useRecordImmunization', () => {
    it('records an immunization', async () => {
      const { result } = renderHook(() => useRecordImmunization(), { wrapper });
      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          vaccine_name: 'BCG',
          date_administered: '2026-01-15',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(healthApi.recordImmunization).toHaveBeenCalled();
    });
  });

  describe('useVerifyImmunization', () => {
    it('verifies an immunization record', async () => {
      const { result } = renderHook(() => useVerifyImmunization(), { wrapper });
      await act(async () => {
        result.current.mutate('imm1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(healthApi.verifyImmunization).toHaveBeenCalledWith('imm1');
    });
  });
});
