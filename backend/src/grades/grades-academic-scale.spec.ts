import { calculateGpaSummary, letterToPoints } from './grades-academic.helper';
import {
  maxScalePoints,
  pointsForLetter,
  type GradeRange,
} from './grades-scale.helper';

/**
 * BrightPath serves 54 countries and the scale is tenant-configured: schools
 * persist their own `points` per band. GPA hard-coded the US 4.0 convention, so
 * a school on a 5.0 scale had A treated as 4 (understating every student) and
 * any label outside the US map — common in national systems — was dropped from
 * the average entirely. The standing bands were absolute too, so a 3.9 on a 5.0
 * scale (78%) was awarded president's list.
 */
describe('tenant-configured grade scales', () => {
  const FIVE_POINT: GradeRange[] = [
    { letter: 'A', points: 5 },
    { letter: 'B', points: 4 },
    { letter: 'C', points: 3 },
    { letter: 'D', points: 2 },
    { letter: 'E', points: 1 },
    { letter: 'F', points: 0 },
  ];

  describe('pointsForLetter', () => {
    it('reads the tenant points for a letter', () => {
      expect(pointsForLetter(FIVE_POINT, 'A')).toBe(5);
      expect(pointsForLetter(FIVE_POINT, 'B')).toBe(4);
    });

    it('matches case- and whitespace-insensitively', () => {
      expect(pointsForLetter(FIVE_POINT, ' a ')).toBe(5);
    });

    it('accepts the grade_points alias and the `grade` label field', () => {
      expect(pointsForLetter([{ grade: 'A1', grade_points: 9 }], 'A1')).toBe(9);
    });

    it('returns null for an unconfigured letter or empty scale', () => {
      expect(pointsForLetter(FIVE_POINT, 'Z')).toBeNull();
      expect(pointsForLetter([], 'A')).toBeNull();
      expect(pointsForLetter(null, 'A')).toBeNull();
    });

    it('ignores a band whose points are missing or non-finite', () => {
      expect(pointsForLetter([{ letter: 'A' }], 'A')).toBeNull();
      expect(
        pointsForLetter([{ letter: 'A', points: Number.NaN }], 'A'),
      ).toBeNull();
    });
  });

  describe('maxScalePoints', () => {
    it('returns the highest configured points', () => {
      expect(maxScalePoints(FIVE_POINT)).toBe(5);
    });

    it('returns null when nothing is configured', () => {
      expect(maxScalePoints(null)).toBeNull();
      expect(maxScalePoints([{ letter: 'A' }])).toBeNull();
    });
  });

  describe('letterToPoints', () => {
    it('REGRESSION: honours the tenant scale over the built-in 4.0 map', () => {
      expect(letterToPoints('A', FIVE_POINT)).toBe(5);
      expect(letterToPoints('B', FIVE_POINT)).toBe(4);
    });

    it('REGRESSION: scores a national label the US map does not know', () => {
      // Previously returned null, so the course was silently dropped from GPA.
      expect(letterToPoints('A1', [{ letter: 'A1', points: 9 }])).toBe(9);
    });

    it('FR-002: has no built-in 4.0 letter table when no scale is configured', () => {
      // The Blueprint table is a non-normative example (BP-BLUEPRINT-0579-001).
      expect(letterToPoints('A')).toBeNull();
      expect(letterToPoints('B-')).toBeNull();
      expect(letterToPoints('F')).toBeNull();
    });

    it('FR-002: an unknown label with no scale is still null, not zero', () => {
      // Scoring it 0 would drag the average down; excluding it is correct.
      expect(letterToPoints('A1')).toBeNull();
      expect(letterToPoints(null)).toBeNull();
    });

    it('FR-002: a band the scale omits is unmapped, not filled from a 4.0 table', () => {
      expect(letterToPoints('C', [{ letter: 'A', points: 5 }])).toBeNull();
    });
  });

  describe('calculateGpaSummary', () => {
    const rows = [
      { grade: 'A', credits_earned: 3, semester_id: 't1' },
      { grade: 'B', credits_earned: 1, semester_id: 't1' },
    ] as never;

    it('REGRESSION: computes GPA on the tenant scale', () => {
      // (5*3 + 4*1) / 4 = 4.75 on a 5.0 scale.
      expect(calculateGpaSummary(rows, 't1', FIVE_POINT).cumulativeGpa).toBe(
        4.75,
      );
    });

    it('FR-002: never computes a GPA from a 4.0 default when no scale is given', () => {
      // Every letter is unmapped without the tenant scale, so nothing counts.
      const summary = calculateGpaSummary(rows, 't1');
      expect(summary.totalCredits).toBe(0);
      expect(summary.cumulativeGpa).toBe(0);
    });
  });
});
