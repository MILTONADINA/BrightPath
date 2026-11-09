import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  fetchStudentEnrollments: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } }),
  createCourseEnrollment: vi.fn().mockResolvedValue({ id: 'enroll-1' }),
  updateEnrollmentGrade: vi.fn().mockResolvedValue({ id: 'enroll-1', letter_grade: 'A' }),
  fetchStudentGPA: vi.fn().mockResolvedValue([]),
  calculateStudentGPA: vi.fn().mockResolvedValue({ gpa: 3.5 }),
  fetchTranscriptRequests: vi.fn().mockResolvedValue([]),
  createTranscriptRequest: vi.fn().mockResolvedValue({ id: 'transcript-1' }),
  updateTranscriptStatus: vi.fn().mockResolvedValue({ id: 'transcript-1' }),
  fetchProgramRequirements: vi.fn().mockResolvedValue([]),
  gradeToPoints: vi.fn().mockReturnValue(4.0),
}));

vi.mock('@/lib/api/tertiary', () => ({
  registerStudentForCourse: vi.fn().mockResolvedValue({ id: 'reg-1' }),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useStudentEnrollments,
  useEnrollInCourse,
  useUpdateEnrollmentGrade,
  useStudentGPA,
  useCalculateGPA,
  useTranscriptRequests,
  useRequestTranscript,
  useUpdateTranscriptStatus,
  useProgramRequirements,
  getStandingLabel,
  checkGraduationEligibility,
} from '@/hooks/useCourseCredits';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentEnrollments', () => {
  it('is idle when studentId is not provided', () => {
    const { result } = renderHook(() => useStudentEnrollments(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('returns query object when studentId is provided', () => {
    const { result } = renderHook(() => useStudentEnrollments('s1'), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useEnrollInCourse', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useEnrollInCourse(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useEnrollInCourse(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useUpdateEnrollmentGrade', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUpdateEnrollmentGrade(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useStudentGPA', () => {
  it('is idle when studentId is not provided', () => {
    const { result } = renderHook(() => useStudentGPA(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCalculateGPA', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useCalculateGPA(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useTranscriptRequests', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useTranscriptRequests(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useRequestTranscript', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useRequestTranscript(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useUpdateTranscriptStatus', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUpdateTranscriptStatus(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useProgramRequirements', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useProgramRequirements(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('getStandingLabel', () => {
  it('returns Good Standing for good', () => {
    expect(getStandingLabel('good')).toBe('Good Standing');
  });

  it('returns Academic Probation for probation', () => {
    expect(getStandingLabel('probation')).toBe('Academic Probation');
  });

  it('returns Dean\'s List for dean_list', () => {
    expect(getStandingLabel('dean_list')).toBe("Dean's List");
  });
});

describe('checkGraduationEligibility', () => {
  const mockReqs = { total_credits_required: 120, min_gpa_required: 2.0 } as Parameters<typeof checkGraduationEligibility>[2];

  it('returns eligible true when all requirements met', () => {
    const result = checkGraduationEligibility(3.5, 120, mockReqs);
    expect(result.eligible).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('returns eligible false when credits insufficient', () => {
    const result = checkGraduationEligibility(3.5, 90, mockReqs);
    expect(result.eligible).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it('returns eligible false when GPA below minimum', () => {
    const result = checkGraduationEligibility(1.5, 120, mockReqs);
    expect(result.eligible).toBe(false);
  });
});
