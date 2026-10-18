import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  assessmentExport: vi.fn(),
  studentExport: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('@/lib/exportUtils', () => ({
  exportAssessmentGrades: mocks.assessmentExport,
  exportStudentReport: mocks.studentExport,
}));
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }));

import {
  useAssessmentGradeExport,
  useStudentGradeExport,
} from '@/hooks/useGradeExportActions';

const assessment = {
  id: 'assessment-1', tenant_id: 'tenant-1', name: 'Midterm', type: 'exam' as const,
  weight: 40, max_marks: 100, status: 'released' as const,
  created_at: '2026-08-01T00:00:00Z', updated_at: '2026-08-01T00:00:00Z',
};

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

beforeEach(() => vi.clearAllMocks());

describe('grade export actions', () => {
  it('awaits the teacher export, blocks duplicate clicks, and reports rejection without success', async () => {
    const pending = deferred();
    mocks.assessmentExport.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useAssessmentGradeExport([{}], assessment, undefined));

    let first!: Promise<void>;
    act(() => { first = result.current.handleExport(); });
    expect(result.current.isExporting).toBe(true);

    await act(async () => { await result.current.handleExport(); });
    expect(mocks.assessmentExport).toHaveBeenCalledTimes(1);

    await act(async () => { pending.reject(new Error('workbook import failed')); await first; });
    expect(mocks.error).toHaveBeenCalledWith('Failed to export grades');
    expect(mocks.success).not.toHaveBeenCalled();
    expect(result.current.isExporting).toBe(false);
  });

  it('announces teacher success only after the completed download promise', async () => {
    const pending = deferred();
    mocks.assessmentExport.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useAssessmentGradeExport([{}], assessment, undefined));

    let operation!: Promise<void>;
    act(() => { operation = result.current.handleExport(); });
    expect(mocks.success).not.toHaveBeenCalled();

    await act(async () => { pending.resolve(); await operation; });
    expect(mocks.success).toHaveBeenCalledWith('Grades exported successfully');
  });

  it('applies the same pending and rejection contract to the student report', async () => {
    const pending = deferred();
    mocks.studentExport.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useStudentGradeExport('Amina Diallo', [{}]));

    let operation!: Promise<void>;
    act(() => { operation = result.current.handleExport(); });
    expect(result.current.isExporting).toBe(true);
    await act(async () => { pending.reject(new Error('download failed')); await operation; });

    expect(mocks.error).toHaveBeenCalledWith('Failed to export report');
    expect(mocks.success).not.toHaveBeenCalled();
    expect(result.current.isExporting).toBe(false);
  });
});
