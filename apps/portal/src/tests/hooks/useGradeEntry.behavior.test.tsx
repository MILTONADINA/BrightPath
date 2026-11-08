/**
 * useGradeEntry — regression tests for TWO shipped HIGH defects.
 *
 * (A) Previously saved marks never prefilled: the init effect read
 *     `existingGrade.score` / `.grade`, but GET /assessments/:id/grades returns
 *     raw `grades` rows whose columns are `marks_obtained` (Decimal → JSON
 *     STRING) and `letter_grade` (schema.prisma model grades). Every box came
 *     back empty the next day and the progress card read 0.
 *
 * (B) The offline save queued the WHOLE grade ARRAY as ONE sync operation.
 *     useOfflineSync/helpers.ts::processSingleOperation POSTs `operation.data`
 *     as a SINGLE record to /sync/record/grades, so the batch 400'd and was
 *     permanently discarded after 3 retries — after the teacher was told
 *     "Grades saved offline".
 *
 * Unlike the logic-focused useGradeEntry.test.ts, every heavy transitive
 * dependency is vi.mock'd here, so the real hook is exercised. The unique
 * basename also keeps both tests inside TypeScript's application program.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// ── Mocks (declared before the hook import; vi.mock is hoisted) ──────────────

const hookState: {
  assessment: Record<string, unknown> | undefined;
  existingGrades: unknown[];
  enrollments: Array<{ student_id: string }>;
  isOnline: boolean;
} = {
  assessment: undefined,
  existingGrades: [],
  enrollments: [],
  isOnline: true,
};

const mutateAsync = vi.fn(async (_rows: GradeUpsertRow[]) => []);
const statusMutateAsync = vi.fn(async () => ({}));

vi.mock('@/hooks/useGrades', () => ({
  useAssessment: () => ({ data: hookState.assessment, isLoading: false }),
  useAssessmentGrades: () => ({ data: hookState.existingGrades, isLoading: false }),
  useAssessmentStats: () => ({ data: undefined }),
  useBulkUpsertGrades: () => ({ mutateAsync, isPending: false }),
  useUpdateAssessmentStatus: () => ({ mutateAsync: statusMutateAsync, isPending: false }),
  calculateLetterGrade: (score: number, max: number) =>
    (score / max) * 100 >= 80 ? 'A' : 'C',
}));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({ data: hookState.enrollments, isLoading: false }),
}));

vi.mock('@/hooks/useOffline', () => ({
  useNetworkStatus: () => ({ isOnline: hookState.isOnline }),
}));

vi.mock('@/lib/exportUtils', () => ({ exportAssessmentGrades: vi.fn() }));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}));

import { useGradeEntry } from '@/hooks/useGradeEntry/useGradeEntry';
import {
  toGradeData,
  type GradeUpsertRow,
} from '@/hooks/useGradeEntry/helpers';
import { toast } from 'sonner';

const ASSESSMENT = {
  id: 'a1',
  subject_id: '11111111-1111-4111-8111-111111111111',
  class_id: '22222222-2222-4222-8222-222222222222',
  term_id: '33333333-3333-4333-8333-333333333333',
  max_marks: 100,
  status: 'draft',
};


beforeEach(() => {
  mutateAsync.mockClear();
  statusMutateAsync.mockClear();
  hookState.assessment = { ...ASSESSMENT };
  hookState.existingGrades = [];
  hookState.enrollments = [];
  hookState.isOnline = true;
});

afterEach(() => {
  vi.useRealTimers();
});

// ── (A) prefill ─────────────────────────────────────────────────────────────

describe('useGradeEntry — prefill from saved grades (HIGH regression A)', () => {
  it('prefills from the BACKEND column names (marks_obtained / letter_grade), Number()-ing the Decimal string', async () => {
    hookState.enrollments = [{ student_id: 's1' }, { student_id: 's2' }];
    // Exactly what AssessmentsGradesService.findGrades returns: a raw
    // prisma.grades row. marks_obtained is @db.Decimal(6,2) → JSON string.
    hookState.existingGrades = [
      {
        id: 'g1',
        student_id: 's1',
        marks_obtained: '45.00',
        letter_grade: 'B',
        remarks: 'Good effort',
        max_marks: 100,
      },
    ];

    const { result } = renderHook(() => useGradeEntry('a1'));

    await waitFor(() => expect(result.current.grades.s1).toBeDefined());

    expect(result.current.grades.s1).toEqual({
      score: 45,
      grade: 'B',
      remarks: 'Good effort',
    });
    // The old code read `.score` (undefined) — assert the real numeric type so
    // a string "45.00" can never silently flow into the percentage maths.
    expect(typeof result.current.grades.s1.score).toBe('number');
    // A student with no saved grade stays blank.
    expect(result.current.grades.s2).toEqual({ score: null, grade: '', remarks: '' });
  });

  it('a prefilled sheet is immediately re-savable (progress is not 0)', async () => {
    hookState.enrollments = [{ student_id: 's1' }];
    hookState.existingGrades = [
      { student_id: 's1', marks_obtained: '45.00', letter_grade: 'B', remarks: '' },
    ];

    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s1?.score).toBe(45));

    await act(async () => {
      await result.current.handleSaveGrades();
    });

    expect(mutateAsync).toHaveBeenCalledTimes(1);
    const rows = mutateAsync.mock.calls[0][0] as unknown as GradeUpsertRow[];
    expect(rows).toHaveLength(1);
    expect(rows[0].marks_obtained).toBe(45);
  });

  it('toGradeData handles null/absent marks and a numeric (non-string) Decimal', () => {
    expect(toGradeData(undefined)).toEqual({ score: null, grade: '', remarks: '' });
    expect(toGradeData({ student_id: 's1', marks_obtained: null })).toEqual({
      score: null,
      grade: '',
      remarks: '',
    });
    expect(toGradeData({ student_id: 's1', marks_obtained: 72.5, letter_grade: 'A' })).toEqual({
      score: 72.5,
      grade: 'A',
      remarks: '',
    });
    // A zero mark is a REAL mark and must survive (not be coerced to null).
    expect(toGradeData({ student_id: 's1', marks_obtained: '0.00' }).score).toBe(0);
  });
});

// ── (B) offline: refused with an explicit error, never queued (LB-18) ──────

describe('useGradeEntry — offline saves are refused, not queued (LB-18)', () => {
  beforeEach(() => {
    vi.mocked(toast.error).mockClear();
    hookState.isOnline = false;
    hookState.enrollments = [{ student_id: 's1' }, { student_id: 's2' }];
    hookState.existingGrades = [
      { student_id: 's1', marks_obtained: '40.00', letter_grade: 'F', remarks: '' },
      { student_id: 's2', marks_obtained: '90.00', letter_grade: 'A', remarks: '' },
    ];
  });

  it('handleSaveGrades shows an explicit error and writes nothing', async () => {
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveGrades();
    });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/not saved: you are offline/i));
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('handleSaveDraft shows an explicit error and writes nothing', async () => {
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/not saved: you are offline/i));
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('a connection lost mid-save is reported as not saved, never queued', async () => {
    hookState.isOnline = true;
    mutateAsync.mockRejectedValueOnce(new Error('Network Error: fetch failed'));

    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveGrades();
    });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/connection was lost/i));
  });
});

// ── (C) letters come from the SCHOOL'S bands, never a hardcoded ladder ───────

/**
 * INV-CONTRACT-006. handleScoreChange used to letter the typed mark with
 * autoCalculate.calculateGrade — DEFAULT_PERCENTAGE_SCALE, an A>=80/B>=70/
 * C>=60/D>=50/F ladder no tenant configured — and buildGradesToSave PERSISTS
 * that letter as `letter_grade`, which grades-create-letter.helper treats as
 * authoritative over the tenant's own bands. A Distinction/Merit/Pass school
 * had "B" written over its own ladder.
 */
describe('useGradeEntry — letter grades come from the tenant scale (INV-CONTRACT-006)', () => {
  const SCHOOL_BANDS = [
    { grade: 'DIST', min_score: 80, max_score: 100, points: 3, description: '' },
    { grade: 'MERIT', min_score: 60, max_score: 79, points: 2, description: '' },
    { grade: 'PASS', min_score: 40, max_score: 59, points: 1, description: '' },
    { grade: 'FAIL', min_score: 0, max_score: 39, points: 0, description: '' },
  ];

  beforeEach(() => {
    hookState.isOnline = true;
    hookState.enrollments = [{ student_id: 's1' }];
    hookState.existingGrades = [];
  });

  it("previews and saves the SCHOOL'S band for a typed mark", async () => {
    const { result } = renderHook(() => useGradeEntry('a1', SCHOOL_BANDS));
    await waitFor(() => expect(result.current.grades.s1).toBeTruthy());

    act(() => result.current.handleScoreChange('s1', '70'));
    // 70% is MERIT here; the hardcoded ladder called it "B".
    await waitFor(() => expect(result.current.grades.s1.grade).toBe('MERIT'));

    await act(async () => {
      await result.current.handleSaveGrades();
    });
    const rows = mutateAsync.mock.calls[0][0] as unknown as GradeUpsertRow[];
    expect(rows[0].letter_grade).toBe('MERIT');
  });

  it('sends NO letter when the school has no scale — the server stamps it', async () => {
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s1).toBeTruthy());

    act(() => result.current.handleScoreChange('s1', '70'));
    await waitFor(() => expect(result.current.grades.s1.score).toBe(70));
    expect(result.current.grades.s1.grade).toBe('');

    await act(async () => {
      await result.current.handleSaveGrades();
    });
    const rows = mutateAsync.mock.calls[0][0] as unknown as GradeUpsertRow[];
    expect(rows[0]).not.toHaveProperty('letter_grade');
  });

  it("letters an imported row with the school's band (the old import threw: no such export)", async () => {
    const { result } = renderHook(() => useGradeEntry('a1', SCHOOL_BANDS));
    await waitFor(() => expect(result.current.grades.s1).toBeTruthy());

    act(() =>
      result.current.handleImportSuccess([{ student_id: 's1', score: 85, remarks: '' }])
    );
    await waitFor(() => expect(result.current.grades.s1.grade).toBe('DIST'));
  });
});

describe('useGradeEntry backend assessment status', () => {
  it.each(['draft', 'submitted', 'verified', 'released'])('recalls only submitted assessments when status is %s', async (status) => {
    hookState.assessment = { ...ASSESSMENT, status };
    hookState.enrollments = [{ student_id: 's1' }];
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s1).toBeTruthy());
    act(() => result.current.handleScoreChange('s1', '72'));
    await act(async () => { await result.current.handleSaveDraft(true); });
    expect(mutateAsync).toHaveBeenCalled();
    if (status === 'submitted') {
      expect(statusMutateAsync).toHaveBeenCalledWith({ id: 'a1', status: 'draft' });
    } else {
      expect(statusMutateAsync).not.toHaveBeenCalled();
    }
  });
});
