import { describe, it, expect } from 'vitest';
import {
  ASSESSMENT_TYPES,
  PASS_MARK_DEFAULT,
  ASSESSMENT_STATUS,
} from '@/lib/constants/grades';

describe('grades constants', () => {
  // ------------------------------------------------------------------ ASSESSMENT_TYPES
  describe('ASSESSMENT_TYPES', () => {
    it('is an array', () => {
      expect(Array.isArray(ASSESSMENT_TYPES)).toBe(true);
    });

    it('exactly matches the backend AssessmentType enum values', () => {
      const values = ASSESSMENT_TYPES.map((a) => a.value);
      // backend/src/assessments/dto/create-assessment.dto.ts AssessmentType
      expect(values).toEqual([
        'exam',
        'quiz',
        'assignment',
        'project',
        'cat',
        'midterm',
        'final',
      ]);
    });

    it('every entry has value and label', () => {
      expect(ASSESSMENT_TYPES.length).toBeGreaterThan(0);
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
      expect(Object.values(ASSESSMENT_STATUS).length).toBeGreaterThan(0);
      for (const val of Object.values(ASSESSMENT_STATUS)) {
        expect(typeof val).toBe('string');
        expect(val.length).toBeGreaterThan(0);
      }
    });
  });
});
