import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const importStudentsViaEdgeFunction = vi.fn().mockResolvedValue({ successful: 5, failed: 0 });
const getCurrentUserContext = vi.fn().mockResolvedValue({ tenant_id: 't1' });
const importGrades = vi.fn().mockResolvedValue({
  success: true,
  imported_count: 2,
  error_count: 0,
});
const parse = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('@/lib/api/students', () => ({
  importStudentsViaEdgeFunction: (...args: unknown[]) => importStudentsViaEdgeFunction(...args),
  getCurrentUserContext: (...args: unknown[]) => getCurrentUserContext(...args),
}));

vi.mock('@/lib/api/grades', () => ({
  importGrades: (...args: unknown[]) => importGrades(...args),
}));

vi.mock('papaparse', () => ({
  default: { parse: (...args: unknown[]) => parse(...args) },
}));

vi.mock('sonner', () => ({
  toast: {
    success: (...a: unknown[]) => toastSuccess(...a),
    error: (...a: unknown[]) => toastError(...a),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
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

import { useImport } from '@/hooks/useImport';

function fakeFile(text: string): File {
  return { text: () => Promise.resolve(text) } as unknown as File;
}

describe('useImport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    importGrades.mockResolvedValue({ success: true, imported_count: 2, error_count: 0 });
  });

  it('returns importStudents, importGrades, and isImporting', () => {
    parse.mockReturnValue({ data: [], errors: [] });
    const { result } = renderHook(() => useImport());
    expect(result.current).toBeDefined();
    expect(typeof result.current.importStudents).toBe('function');
    expect(typeof result.current.importGrades).toBe('function');
    expect(typeof result.current.isImporting).toBe('boolean');
  });

  it('isImporting starts as false', () => {
    parse.mockReturnValue({ data: [], errors: [] });
    const { result } = renderHook(() => useImport());
    expect(result.current.isImporting).toBe(false);
  });

  it('calls importGrades with (assessmentId, [{student_id, score:number}]) grouped by assessment', async () => {
    parse.mockReturnValue({
      data: [
        { assessment_id: 'a1', student_id: 's1', score: '80' },
        { assessment_id: 'a1', student_id: 's2', score: '55' },
        { assessment_id: 'a2', student_id: 's3', score: '90' },
      ],
      errors: [],
    });

    const { result } = renderHook(() => useImport());
    await act(async () => {
      await result.current.importGrades(fakeFile('csv'));
    });

    expect(importGrades).toHaveBeenCalledTimes(2);
    // Grouped by assessment_id; tenant_id is NOT passed by the client.
    expect(importGrades).toHaveBeenCalledWith('a1', [
      { student_id: 's1', score: 80 },
      { student_id: 's2', score: 55 },
    ]);
    expect(importGrades).toHaveBeenCalledWith('a2', [{ student_id: 's3', score: 90 }]);
    // Aggregates real API fields (imported_count/error_count), not successful/failed.
    expect(toastSuccess).toHaveBeenCalledWith('Imported 4 grades');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('rejects a grade CSV missing required columns before hitting the API', async () => {
    parse.mockReturnValue({
      data: [{ student_id: 's1', score: '80' }], // no assessment_id
      errors: [],
    });

    const { result } = renderHook(() => useImport());
    await act(async () => {
      await result.current.importGrades(fakeFile('csv'));
    });

    expect(importGrades).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining('Missing required fields: assessment_id')
    );
  });

  it('rejects the whole CSV when one data row is invalid instead of importing a prefix', async () => {
    parse.mockReturnValue({
      data: [
        { assessment_id: 'a1', student_id: 's1', score: '80' },
        { assessment_id: 'a1', student_id: 's2', score: 'not-a-score' },
      ],
      errors: [],
    });

    const { result } = renderHook(() => useImport());
    await act(async () => {
      await result.current.importGrades(fakeFile('csv'));
    });

    expect(importGrades).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('row 3: invalid score'));
  });
});
