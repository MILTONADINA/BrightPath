import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  verifyAssessmentAsHOD: vi.fn().mockResolvedValue({ id: 'a1', name: 'Assessment 1', class_id: 'c1' }),
  verifyAssessmentAsExamOfficer: vi.fn().mockResolvedValue({ id: 'a1', name: 'Assessment 1' }),
  releaseGrades: vi.fn().mockResolvedValue({ id: 'a1', name: 'Assessment 1', class_id: 'c1' }),
  rejectAssessment: vi.fn().mockResolvedValue({ id: 'a1', success: true }),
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
  logGradeVerification: vi.fn().mockResolvedValue(undefined),
  logGradeRelease: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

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
  it('useVerifyAsHOD returns a mutation', () => {
    const { result } = renderHook(() => useVerifyAsHOD(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useVerifyAsExamOfficer returns a mutation', () => {
    const { result } = renderHook(() => useVerifyAsExamOfficer(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useReleaseGrades returns a mutation', () => {
    const { result } = renderHook(() => useReleaseGrades(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useRejectAssessment returns a mutation', () => {
    const { result } = renderHook(() => useRejectAssessment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
