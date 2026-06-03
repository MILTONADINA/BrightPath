import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tertiary', () => ({
  fetchPrograms: vi.fn().mockResolvedValue([]),
  fetchCourses: vi.fn().mockResolvedValue([]),
  fetchCourseOfferings: vi.fn().mockResolvedValue([]),
  enrollStudentInProgram: vi.fn().mockResolvedValue({}),
  registerStudentForCourse: vi.fn().mockResolvedValue({}),
  fetchStudentCourseRegistrations: vi.fn().mockResolvedValue([]),
  updateCourseGrade: vi.fn().mockResolvedValue({}),
  generateTranscript: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/lib/api/tvet', () => ({
  fetchCompetencyUnits: vi.fn().mockResolvedValue([]),
  assessCompetency: vi.fn().mockResolvedValue({}),
  fetchStudentCompetencies: vi.fn().mockResolvedValue([]),
  createIndustryAttachment: vi.fn().mockResolvedValue({}),
  approveIndustryAttachment: vi.fn().mockResolvedValue({}),
  updateAttachmentStatus: vi.fn().mockResolvedValue({}),
  gradeIndustryAttachment: vi.fn().mockResolvedValue({}),
  fetchStudentAttachments: vi.fn().mockResolvedValue([]),
  createLogbookEntry: vi.fn().mockResolvedValue({}),
  fetchAttachmentLogbook: vi.fn().mockResolvedValue([]),
  getCompetencyCompletionSummary: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import { usePrograms, useCourses, useCourseOfferings, useCompetencyUnits, useStudentCompetencies, useStudentAttachments } from '@/hooks/queries/useTertiaryTVET';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTertiaryTVET hooks', () => {
  it('usePrograms returns result', () => {
    const { result } = renderHook(() => usePrograms(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCourses returns result', () => {
    const { result } = renderHook(() => useCourses(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCourseOfferings returns result', () => {
    const { result } = renderHook(() => useCourseOfferings(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCompetencyUnits returns result', () => {
    const { result } = renderHook(() => useCompetencyUnits('prog1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useStudentCompetencies returns result', () => {
    const { result } = renderHook(() => useStudentCompetencies('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useStudentAttachments returns result', () => {
    const { result } = renderHook(() => useStudentAttachments('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });
});
