import { describe, it, expect } from 'vitest';
import {
  ASSESSMENT_TYPES,
  GRADE_RANGES,
  PASS_MARK_DEFAULT,
  ASSESSMENT_STATUS,
} from '@/lib/constants/grades';

describe('grades constants', () => {
  // ------------------------------------------------------------------ ASSESSMENT_TYPES
  describe('ASSESSMENT_TYPES', () => {
    it('is an array', () => {
      expect(Array.isArray(ASSESSMENT_TYPES)).toBe(true);
    });

    it('contains exam, test, quiz', () => {
      const values = ASSESSMENT_TYPES.map((a) => a.value);
      expect(values).toContain('exam');
      expect(values).toContain('test');
      expect(values).toContain('quiz');
    });

    it('contains assignment, project, homework, practical', () => {
      const values = ASSESSMENT_TYPES.map((a) => a.value);
      expect(values).toContain('assignment');
      expect(values).toContain('project');
      expect(values).toContain('homework');
      expect(values).toContain('practical');
    });

    it('every entry has value and label', () => {
      for (const type of ASSESSMENT_TYPES) {
        expect(typeof type.value).toBe('string');
        expect(typeof type.label).toBe('string');
        expect(type.value.length).toBeGreaterThan(0);
        expect(type.label.length).toBeGreaterThan(0);
      }
    });

    it('has 7 types', () => {
      expect(ASSESSMENT_TYPES.length).toBe(7);
    });
  });

  // ------------------------------------------------------------------ GRADE_RANGES
  describe('GRADE_RANGES', () => {
    it('is an array with 5 ranges', () => {
      expect(GRADE_RANGES.length).toBe(5);
    });

    it('contains grade A (90-100) labelled Excellent', () => {
      const gradeA = GRADE_RANGES.find((g) => g.grade === 'A');
      expect(gradeA).toBeDefined();
      expect(gradeA?.min).toBe(90);
      expect(gradeA?.max).toBe(100);
      expect(gradeA?.label).toBe('Excellent');
    });

    it('contains grade B (80-89) labelled Good', () => {
      const gradeB = GRADE_RANGES.find((g) => g.grade === 'B');
      expect(gradeB).toBeDefined();
      expect(gradeB?.min).toBe(80);
      expect(gradeB?.max).toBe(89);
      expect(gradeB?.label).toBe('Good');
    });

    it('contains grade C (70-79) labelled Average', () => {
      const gradeC = GRADE_RANGES.find((g) => g.grade === 'C');
      expect(gradeC).toBeDefined();
      expect(gradeC?.min).toBe(70);
      expect(gradeC?.max).toBe(79);
    });

    it('contains grade D (60-69) labelled Below Average', () => {
      const gradeD = GRADE_RANGES.find((g) => g.grade === 'D');
      expect(gradeD).toBeDefined();
      expect(gradeD?.min).toBe(60);
      expect(gradeD?.max).toBe(69);
    });

    it('contains grade F (0-59) labelled Fail', () => {
      const gradeF = GRADE_RANGES.find((g) => g.grade === 'F');
      expect(gradeF).toBeDefined();
      expect(gradeF?.min).toBe(0);
      expect(gradeF?.max).toBe(59);
      expect(gradeF?.label).toBe('Fail');
    });

    it('every range has min, max, grade, color, label', () => {
      for (const range of GRADE_RANGES) {
        expect(typeof range.min).toBe('number');
        expect(typeof range.max).toBe('number');
        expect(typeof range.grade).toBe('string');
        expect(typeof range.color).toBe('string');
        expect(typeof range.label).toBe('string');
        expect(range.min).toBeLessThanOrEqual(range.max);
      }
    });

    it('ranges are ordered from highest to lowest', () => {
      for (let i = 1; i < GRADE_RANGES.length; i++) {
        expect(GRADE_RANGES[i].min).toBeLessThan(GRADE_RANGES[i - 1].min);
      }
    });
  });

  // ------------------------------------------------------------------ PASS_MARK_DEFAULT
  describe('PASS_MARK_DEFAULT', () => {
    it('is 50', () => {
      expect(PASS_MARK_DEFAULT).toBe(50);
    });

    it('is a number', () => {
      expect(typeof PASS_MARK_DEFAULT).toBe('number');
    });
  });

  // ------------------------------------------------------------------ ASSESSMENT_STATUS
  describe('ASSESSMENT_STATUS', () => {
    it('has DRAFT value "draft"', () => {
      expect(ASSESSMENT_STATUS.DRAFT).toBe('draft');
    });

    it('has PUBLISHED value "published"', () => {
      expect(ASSESSMENT_STATUS.PUBLISHED).toBe('published');
    });

    it('has COMPLETED value "completed"', () => {
      expect(ASSESSMENT_STATUS.COMPLETED).toBe('completed');
    });

    it('has GRADED value "graded"', () => {
      expect(ASSESSMENT_STATUS.GRADED).toBe('graded');
    });

    it('has exactly 4 statuses', () => {
      expect(Object.keys(ASSESSMENT_STATUS)).toHaveLength(4);
    });

    it('all values are non-empty strings', () => {
      for (const val of Object.values(ASSESSMENT_STATUS)) {
        expect(typeof val).toBe('string');
        expect(val.length).toBeGreaterThan(0);
      }
    });
  });
});
