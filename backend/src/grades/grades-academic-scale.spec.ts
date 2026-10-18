import {
  calculateGpaSummary,
  letterToPoints,
  standingFromGpa,
} from './grades-academic.helper';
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

    it('PRESERVATION: falls back to the 4.0 map when no scale is configured', () => {
      expect(letterToPoints('A')).toBe(4.0);
      expect(letterToPoints('B-')).toBe(2.7);
      expect(letterToPoints('F')).toBe(0);
    });

    it('PRESERVATION: an unknown label with no scale is still null, not zero', () => {
      // Scoring it 0 would drag the average down; excluding it is correct.
      expect(letterToPoints('A1')).toBeNull();
      expect(letterToPoints(null)).toBeNull();
    });

    it('falls back per-letter when the scale omits one band', () => {
      expect(letterToPoints('C', [{ letter: 'A', points: 5 }])).toBe(2.0);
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

    it('PRESERVATION: unchanged on the default 4.0 scale', () => {
      // (4*3 + 3*1) / 4 = 3.75
      expect(calculateGpaSummary(rows, 't1').cumulativeGpa).toBe(3.75);
    });
  });

  describe('standingFromGpa', () => {
    it('REGRESSION: does not award president’s list for 3.9 on a 5.0 scale', () => {
      // 3.9/5 = 78%. Absolute thresholds called this president's list.
      expect(standingFromGpa(3.9, 5)).toBe('good');
    });

    it('awards the top band at the equivalent fraction of a 5.0 scale', () => {
      expect(standingFromGpa(4.9, 5)).toBe('president_list');
      expect(standingFromGpa(4.4, 5)).toBe('dean_list');
    });

    it('REGRESSION: a failing student on a 9-point scale is not "good"', () => {
      // 2.0/9 = 22% — the absolute band read this as good standing.
      expect(standingFromGpa(2.0, 9)).toBe('suspension');
    });

    it('PRESERVATION: the 4.0 scale bands are unchanged', () => {
      expect(standingFromGpa(3.9)).toBe('president_list');
      expect(standingFromGpa(3.6)).toBe('dean_list');
      expect(standingFromGpa(2.5)).toBe('good');
      expect(standingFromGpa(1.5)).toBe('probation');
      expect(standingFromGpa(0.5)).toBe('suspension');
    });

    it('PRESERVATION: an absent or nonsensical scale max falls back to 4.0', () => {
      expect(standingFromGpa(3.9, null)).toBe('president_list');
      expect(standingFromGpa(3.9, 0)).toBe('president_list');
    });
  });
});
