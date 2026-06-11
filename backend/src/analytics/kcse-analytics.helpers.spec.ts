import {
  formatDelta,
  gradeToPoints,
  isCollegeQualified,
  isUniversityQualified,
  pointsToGrade,
} from './kcse-analytics.helpers';

describe('kcse-analytics.helpers', () => {
  describe('pointsToGrade', () => {
    it('maps mean points to the nearest letter grade', () => {
      expect(pointsToGrade(12)).toBe('A');
      expect(pointsToGrade(7)).toBe('C+');
      expect(pointsToGrade(1)).toBe('E');
    });

    it('rounds and clamps out-of-range means', () => {
      expect(pointsToGrade(11.6)).toBe('A'); // rounds to 12
      expect(pointsToGrade(15)).toBe('A'); // clamped to 12
      expect(pointsToGrade(0)).toBe('E'); // clamped to 1
      expect(pointsToGrade(-3)).toBe('E');
    });
  });

  describe('gradeToPoints', () => {
    it('returns 0 for a missing grade', () => {
      expect(gradeToPoints(null)).toBe(0);
      expect(gradeToPoints(undefined)).toBe(0);
      expect(gradeToPoints('')).toBe(0);
    });

    it('returns 0 for an unrecognised grade', () => {
      expect(gradeToPoints('Z')).toBe(0);
    });

    it('maps a known grade to its point value', () => {
      expect(gradeToPoints('A')).toBe(12);
      expect(gradeToPoints('C+')).toBe(7);
      expect(gradeToPoints('E')).toBe(1);
    });
  });

  describe('qualification bands', () => {
    it('treats C+ (7) and above as university qualified', () => {
      expect(isUniversityQualified(7)).toBe(true);
      expect(isUniversityQualified(12)).toBe(true);
      expect(isUniversityQualified(6)).toBe(false);
    });

    it('treats C- (5) up to C (6) as college qualified', () => {
      expect(isCollegeQualified(5)).toBe(true);
      expect(isCollegeQualified(6)).toBe(true);
      expect(isCollegeQualified(7)).toBe(false);
      expect(isCollegeQualified(4)).toBe(false);
    });
  });

  describe('formatDelta', () => {
    it('formats a positive delta with a leading plus', () => {
      expect(formatDelta(2.34)).toBe('+2.3');
      expect(formatDelta(0)).toBe('+0.0');
    });

    it('formats a negative delta with a leading minus', () => {
      expect(formatDelta(-1.27)).toBe('-1.3');
    });
  });
});
