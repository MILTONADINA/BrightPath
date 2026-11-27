import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// The real API functions return Promise<void>; mock them accordingly so the
// hooks must not dereference a result (regression guard for the void-deref bug).
vi.mock('@/lib/api/grades', () => ({
  verifyAssessmentAsHOD: vi.fn().mockResolvedValue(undefined),
  verifyAssessmentAsExamOfficer: vi.fn().mockResolvedValue(undefined),
  releaseGrades: vi.fn().mockResolvedValue(undefined),
  rejectAssessment: vi.fn().mockResolvedValue(undefined),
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
  logGradeVerification: vi.fn().mockResolvedValue(undefined),
  logGradeRelease: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import * as gradesApi from '@/lib/api/grades';
import { logGradeVerification, logGradeRelease } from '@/lib/audit/auditLogger';
import {
  useVerifyAsHOD,
  useVerifyAsExamOfficer,
  useReleaseGrades,
  useRejectAssessment,
} from '@/hooks/useGradeVerification';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGradeVerification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('useVerifyAsHOD posts approved=true (boolean), never tenant_id', async () => {
    const { result } = renderHook(() => useVerifyAsHOD(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('a1');
    });
    // Root-cause guard: second arg must be the boolean approve flag, not the
    // tenant uuid, and no actor/tenant id leaks from the client.
    expect(gradesApi.verifyAssessmentAsHOD).toHaveBeenCalledWith('a1', true);
    expect(result.current.isError).toBe(false);
    // Audit log uses a static label, not a property off a void result.
    expect(logGradeVerification).toHaveBeenCalledWith('a1', 'hod', 'Assessment');
  });

  it('useVerifyAsExamOfficer posts approved=true (boolean), never user.id', async () => {
    const { result } = renderHook(() => useVerifyAsExamOfficer(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('a1');
    });
    expect(gradesApi.verifyAssessmentAsExamOfficer).toHaveBeenCalledWith('a1', true);
    expect(result.current.isError).toBe(false);
    expect(logGradeVerification).toHaveBeenCalledWith('a1', 'exam_officer', 'Assessment');
  });

  it('useReleaseGrades calls releaseGrades with id only and does not throw on void', async () => {
    const { result } = renderHook(() => useReleaseGrades(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('a1');
    });
    expect(gradesApi.releaseGrades).toHaveBeenCalledWith('a1');
    expect(result.current.isError).toBe(false);
    expect(logGradeRelease).toHaveBeenCalledWith('a1', 'Assessment');
  });

  it('useRejectAssessment returns a mutation', () => {
    const { result } = renderHook(() => useRejectAssessment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
