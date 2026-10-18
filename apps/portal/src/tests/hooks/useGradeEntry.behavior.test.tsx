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

const queueOperation = vi.fn(async () => 'queued-id');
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

vi.mock('@/hooks/useOfflineSync', () => ({
  useOfflineSync: () => ({
    isOnline: hookState.isOnline,
    queueOperation,
    pendingCount: 0,
  }),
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
  toOfflineGradeSyncRow,
  queueGradesOffline,
  type GradeUpsertRow,
} from '@/hooks/useGradeEntry/helpers';

const ASSESSMENT = {
  id: 'a1',
  subject_id: '11111111-1111-4111-8111-111111111111',
  class_id: '22222222-2222-4222-8222-222222222222',
  term_id: '33333333-3333-4333-8333-333333333333',
  max_marks: 100,
  status: 'draft',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

beforeEach(() => {
  queueOperation.mockClear();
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

// ── (B) offline fan-out ─────────────────────────────────────────────────────

describe('useGradeEntry — offline queue fan-out (HIGH regression B)', () => {
  beforeEach(() => {
    hookState.isOnline = false;
    hookState.enrollments = [{ student_id: 's1' }, { student_id: 's2' }];
    hookState.existingGrades = [
      { student_id: 's1', marks_obtained: '40.00', letter_grade: 'F', remarks: '' },
      { student_id: 's2', marks_obtained: '90.00', letter_grade: 'A', remarks: '' },
    ];
  });

  it('handleSaveGrades queues ONE operation PER grade with a single-object payload', async () => {
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveGrades();
    });

    // Was 1 call carrying an ARRAY (which /sync/record/grades 400s on).
    expect(queueOperation).toHaveBeenCalledTimes(2);
    for (const [op] of queueOperation.mock.calls as unknown as Array<
      [{ type: string; table: string; data: Record<string, unknown> }]
    >) {
      expect(op.type).toBe('create');
      expect(op.table).toBe('grades');
      expect(Array.isArray(op.data)).toBe(false);
      expect(typeof op.data).toBe('object');
      // SyncPushGradeDto is validated with forbidNonWhitelisted: the client
      // record UUID is required and the FK is class_section_id, not class_id.
      expect(op.data.id).toMatch(UUID_RE);
      expect(op.data.class_section_id).toBe(ASSESSMENT.class_id);
      expect(op.data).not.toHaveProperty('class_id');
      expect(typeof op.data.marks_obtained).toBe('number');
    }
    const studentIds = (
      queueOperation.mock.calls as unknown as Array<[{ data: { student_id: string } }]>
    ).map(([op]) => op.data.student_id);
    expect(studentIds.sort()).toEqual(['s1', 's2']);
  });

  it('handleSaveDraft queues ONE operation PER grade too', async () => {
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(queueOperation).toHaveBeenCalledTimes(2);
    expect(
      (queueOperation.mock.calls as unknown as Array<[{ data: unknown }]>).every(
        ([op]) => !Array.isArray(op.data)
      )
    ).toBe(true);
  });

  it('queues only durable grade rows offline and defers verification until reconnect', async () => {
    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveGrades(true);
    });

    const calls = queueOperation.mock.calls as unknown as Array<
      [{ table: string; data: unknown }]
    >;
    expect(calls.filter(([op]) => op.table === 'grades')).toHaveLength(2);
    expect(calls.filter(([op]) => op.table === 'assessments')).toHaveLength(0);
    expect(statusMutateAsync).not.toHaveBeenCalled();
  });

  it('the network-error fallback path also fans out per grade', async () => {
    hookState.isOnline = true;
    mutateAsync.mockRejectedValueOnce(new Error('Network Error: fetch failed'));

    const { result } = renderHook(() => useGradeEntry('a1'));
    await waitFor(() => expect(result.current.grades.s2?.score).toBe(90));

    await act(async () => {
      await result.current.handleSaveGrades();
    });

    expect(queueOperation).toHaveBeenCalledTimes(2);
  });
});

// ── helper-level unit coverage ──────────────────────────────────────────────

describe('offline grade sync-row mapping', () => {
  const row: GradeUpsertRow = {
    assessment_id: 'a1',
    student_id: 's1',
    subject_id: 'subj-1',
    class_id: 'class-1',
    term_id: 'term-1',
    marks_obtained: 40,
    max_marks: 100,
    letter_grade: 'F',
    remarks: 'retake',
  };

  it('renames class_id → class_section_id and adds a v4 id', () => {
    const mapped = toOfflineGradeSyncRow(row);
    expect(mapped).toEqual({
      id: expect.stringMatching(UUID_RE),
      assessment_id: 'a1',
      student_id: 's1',
      subject_id: 'subj-1',
      class_section_id: 'class-1',
      term_id: 'term-1',
      marks_obtained: 40,
      max_marks: 100,
      letter_grade: 'F',
      remarks: 'retake',
    });
    expect(mapped).not.toHaveProperty('class_id');
  });

  it('gives every record a distinct id', () => {
    expect(toOfflineGradeSyncRow(row).id).not.toBe(toOfflineGradeSyncRow(row).id);
  });

  it('queueGradesOffline emits one op per row and nothing for an empty batch', async () => {
    const q = vi.fn();
    await queueGradesOffline(q, [row, { ...row, student_id: 's2' }]);
    expect(q).toHaveBeenCalledTimes(2);

    q.mockClear();
    await queueGradesOffline(q, []);
    expect(q).not.toHaveBeenCalled();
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
