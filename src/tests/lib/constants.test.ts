import { describe, it, expect } from 'vitest';
import { ASSESSMENT_TYPES, GRADE_RANGES, PAYMENT_METHODS, STUDENT_STATUSES } from '@/lib/constants';

describe('Constants', () => {
  describe('ASSESSMENT_TYPES', () => {
    it('should contain all required assessment types', () => {
      expect(ASSESSMENT_TYPES).toContain('exam');
      expect(ASSESSMENT_TYPES).toContain('assignment');
      expect(ASSESSMENT_TYPES).toContain('quiz');
      expect(ASSESSMENT_TYPES).toContain('project');
    });
  });

  describe('GRADE_RANGES', () => {
    it('should have valid grade ranges with no overlaps', () => {
      for (let i = 0; i < GRADE_RANGES.length - 1; i++) {
        const current = GRADE_RANGES[i];
        const next = GRADE_RANGES[i + 1];
        
        expect(current.min).toBeGreaterThanOrEqual(next.max);
      }
    });

    it('should cover full range from 0 to 100', () => {
      const minScore = Math.min(...GRADE_RANGES.map(r => r.min));
      const maxScore = Math.max(...GRADE_RANGES.map(r => r.max));
      
      expect(minScore).toBe(0);
      expect(maxScore).toBe(100);
    });

    it('should not use hard-coded colors', () => {
      GRADE_RANGES.forEach(range => {
        // Should use semantic tokens, not raw colors
        expect(range.color).not.toMatch(/#[0-9a-fA-F]{6}/);
        expect(range.color).not.toMatch(/rgb\(/);
        expect(range.color).not.toMatch(/rgba\(/);
      });
    });
  });

  describe('PAYMENT_METHODS', () => {
    it('should contain all required payment methods', () => {
      expect(PAYMENT_METHODS).toContain('cash');
      expect(PAYMENT_METHODS).toContain('bank');
      expect(PAYMENT_METHODS).toContain('mpesa');
      expect(PAYMENT_METHODS).toContain('card');
    });
  });

  describe('STUDENT_STATUSES', () => {
    it('should contain all required student statuses', () => {
      expect(STUDENT_STATUSES).toContain('active');
      expect(STUDENT_STATUSES).toContain('inactive');
      expect(STUDENT_STATUSES).toContain('graduated');
      expect(STUDENT_STATUSES).toContain('suspended');
    });
  });
});
