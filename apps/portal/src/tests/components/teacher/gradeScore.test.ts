import { describe, expect, it } from 'vitest';
import { gradeScoreError, parseGradeScore } from '@/components/teacher/gradeScore';

describe('assignment grade score editing boundary', () => {
  it('preserves decimal text while editing and accepts two decimal places', () => {
    expect(gradeScoreError('42.50', 100)).toBeNull();
    expect(parseGradeScore('42.50', 100)).toBe(42.5);
  });

  it.each(['', '42.501', '-1', '1e2'])('rejects invalid score text %s', (value) => {
    expect(gradeScoreError(value, 100)).not.toBeNull();
  });

  it('rejects values above the assignment maximum', () => {
    expect(() => parseGradeScore('50.01', 50)).toThrow(/must not exceed 50/i);
  });
});
