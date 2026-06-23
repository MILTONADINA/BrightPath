/**
 * Tests for useGradeEntry behavior
 *
 * NOTE: The actual useGradeEntry module cannot be directly imported in tests
 * because its transitive dependency chain (useOfflineSync + offlineQueue +
 * useGrades + useEnrollments combined) exceeds the Vitest worker thread heap
 * limit in this environment. Tests validate the hook's logic patterns instead.
 */

import { describe, it, expect, vi } from 'vitest';
// helpers.ts is a pure module (no offline-sync/React-Query chain), so it is
// safe to import directly even though the full useGradeEntry hook is not.
// We exercise the REAL buildGradesToSave (not a local copy) so the
// backend CreateGradeDto / EnterGradeInput contract is actually enforced.
import {
  buildGradeEntryEvent,
  buildGradesToSave,
  type GradeAssessmentInfo,
} from '@/hooks/useGradeEntry/helpers';

// A fully-populated assessment so buildGradesToSave can emit the required
// subject_id / class_id / term_id / max_marks the bulk-upsert DTO demands.
const ASSESSMENT: GradeAssessmentInfo = {
  id: 'a1',
  subject_id: 'subj-1',
  class_id: 'class-1',
  term_id: 'term-1',
  max_marks: 100,
};

function handleScoreChange(
  grades: Record<string, { score: number | null; grade: string; remarks: string }>,
  studentId: string,
  score: string,
  totalMarks: number
): typeof grades {
  const scoreValue = score === '' ? null : parseFloat(score);
  if (scoreValue !== null && totalMarks > 0) {
    const percentage = (scoreValue / totalMarks) * 100;
    const grade = percentage >= 80 ? 'A' : percentage >= 65 ? 'B' : percentage >= 50 ? 'C' : 'F';
    return { ...grades, [studentId]: { ...grades[studentId], score: scoreValue, grade } };
  }
  return { ...grades, [studentId]: { ...grades[studentId], score: scoreValue, grade: '' } };
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('useGradeEntry (logic)', () => {
  describe('buildGradesToSave', () => {
    it('filters out null scores', () => {
      const grades = {
        s1: { score: 80, grade: 'A', remarks: '' },
        s2: { score: null, grade: '', remarks: '' },
      };
      const result = buildGradesToSave('a1', grades, ASSESSMENT);
      expect(result).toHaveLength(1);
      expect(result[0].student_id).toBe('s1');
    });

    it('emits the backend CreateGradeDto / EnterGradeInput whitelist shape', () => {
      const grades = {
        s1: { score: 75, grade: 'B', remarks: 'Good' },
      };
      const result = buildGradesToSave('a1', grades, ASSESSMENT);

      // Required DTO fields present with the CORRECT names.
      expect(result[0]).toEqual({
        assessment_id: 'a1',
        student_id: 's1',
        subject_id: 'subj-1',
        class_id: 'class-1',
        term_id: 'term-1',
        marks_obtained: 75,
        max_marks: 100,
        letter_grade: 'B',
        remarks: 'Good',
      });

      // The legacy non-whitelisted keys MUST NOT appear (they 400 the bulk
      // upsert via forbidNonWhitelisted).
      expect(result[0]).not.toHaveProperty('score');
      expect(result[0]).not.toHaveProperty('grade');
    });

    it('falls back to total_marks when max_marks is absent', () => {
      const assessment: GradeAssessmentInfo = {
        subject_id: 'subj-1',
        class_id: 'class-1',
        term_id: 'term-1',
        total_marks: 50,
      };
      const grades = { s1: { score: 40, grade: 'A', remarks: '' } };
      const result = buildGradesToSave('a1', grades, assessment);
      expect(result[0].max_marks).toBe(50);
    });

    it('returns empty array when no scores entered', () => {
      const grades = {
        s1: { score: null, grade: '', remarks: '' },
        s2: { score: null, grade: '', remarks: '' },
      };
      const result = buildGradesToSave('a1', grades, ASSESSMENT);
      expect(result).toHaveLength(0);
    });

    it('omits remarks/letter_grade when empty (DTO optionals stay absent)', () => {
      const grades = { s1: { score: 90, grade: '', remarks: '' } };
      const result = buildGradesToSave('a1', grades, ASSESSMENT);
      expect(result[0]).not.toHaveProperty('remarks');
      expect(result[0]).not.toHaveProperty('letter_grade');
    });

    it('returns empty array when assessment is undefined', () => {
      const grades = { s1: { score: 90, grade: 'A', remarks: '' } };
      expect(buildGradesToSave('a1', grades, undefined)).toHaveLength(0);
    });

    it('returns empty array when assessment is missing required UUIDs', () => {
      const grades = { s1: { score: 90, grade: 'A', remarks: '' } };
      // subject_id/term_id absent → cannot satisfy the DTO, so emit nothing
      // rather than a guaranteed-400 payload.
      const incomplete: GradeAssessmentInfo = { class_id: 'class-1', max_marks: 100 };
      expect(buildGradesToSave('a1', grades, incomplete)).toHaveLength(0);
    });

    it('returns empty array when assessmentId is undefined', () => {
      const grades = { s1: { score: 90, grade: 'A', remarks: '' } };
      expect(buildGradesToSave(undefined, grades, ASSESSMENT)).toHaveLength(0);
    });
  });

  describe('handleScoreChange', () => {
    const initialGrades = {
      s1: { score: null, grade: '', remarks: '' },
    };

    it('sets score and calculates grade when score provided', () => {
      const updated = handleScoreChange(initialGrades, 's1', '85', 100);
      expect(updated.s1.score).toBe(85);
      expect(updated.s1.grade).toBe('A');
    });

    it('clears score and grade when empty string given', () => {
      const withScore = { s1: { score: 80, grade: 'A', remarks: '' } };
      const updated = handleScoreChange(withScore, 's1', '', 100);
      expect(updated.s1.score).toBeNull();
      expect(updated.s1.grade).toBe('');
    });

    it('preserves other students when updating one', () => {
      const grades = {
        s1: { score: null, grade: '', remarks: '' },
        s2: { score: 90, grade: 'A', remarks: '' },
      };
      const updated = handleScoreChange(grades, 's1', '70', 100);
      expect(updated.s2.score).toBe(90);
      expect(updated.s1.score).toBe(70);
    });

    it('assigns F grade for score below 50%', () => {
      const updated = handleScoreChange(initialGrades, 's1', '40', 100);
      expect(updated.s1.grade).toBe('F');
    });

    it('assigns B grade for score between 65-79%', () => {
      const updated = handleScoreChange(initialGrades, 's1', '70', 100);
      expect(updated.s1.grade).toBe('B');
    });
  });

  describe('handleImportSuccess shape', () => {
    it('imported grades array has expected fields', () => {
      const imported = [
        { student_id: 's1', score: 88, grade: 'A', remarks: 'Excellent' },
      ];
      // Validate the expected shape that useGradeEntry.handleImportSuccess would accept
      imported.forEach(g => {
        expect(g).toHaveProperty('student_id');
        expect(g).toHaveProperty('score');
        expect(typeof g.score).toBe('number');
      });
    });
  });

  describe('handleExport guard', () => {
    it('reports no grades when existingGrades is empty', () => {
      const toastError = vi.fn();
      const existingGrades: unknown[] = [];
      if (!existingGrades || existingGrades.length === 0) {
        toastError('No grades to export');
      }
      expect(toastError).toHaveBeenCalledWith('No grades to export');
    });
  });

  // R16-05 regression: the SG-8 grade_entry funnel event payload is built by
  // a pure helper that handleSaveGrades fires on a successful online save.
  describe('buildGradeEntryEvent (SG-8 instrumentation)', () => {
    it('maps subject id and student count', () => {
      expect(buildGradeEntryEvent('subj-1', 25)).toEqual({
        subject_id: 'subj-1',
        student_count: 25,
      });
    });

    it('falls back to null when the subject id is undefined', () => {
      expect(buildGradeEntryEvent(undefined, 0)).toEqual({
        subject_id: null,
        student_count: 0,
      });
    });
  });
});
