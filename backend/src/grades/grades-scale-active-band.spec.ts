import { calculateLetterGrade, type GradeRange } from './grades-scale.helper';

/**
 * A school RETIRES a band rather than deleting it (the setup wizard writes
 * `is_active: input.is_active ?? true` into grading_systems.grade_ranges), and
 * every other surface honours the flag: the Flutter model filters
 * `bands.where((b) => b.isActive)`, the portal's letterFromScale filters
 * `b.is_active !== false`, and getEffectiveScale publishes the flag per band.
 *
 * The backend read every band regardless — so the one place that actually
 * STAMPS the letter onto grades.letter_grade could award a band the school had
 * switched off, contradicting the ladder shown on the phone for the same marks.
 *
 * Convention under test (must match all four surfaces): ABSENT means ACTIVE;
 * only an explicit `false` retires a band.
 */
describe('calculateLetterGrade — retired (is_active: false) bands', () => {
  it('skips a deactivated band and awards the next active one down', () => {
    const ranges: GradeRange[] = [
      { grade: 'B', min_score: 80, is_active: false },
      { grade: 'C', min_score: 70 },
    ];
    expect(calculateLetterGrade(85, ranges)).toBe('C');
  });

  it('treats a band with NO is_active key as ACTIVE (pre-flag rows)', () => {
    const ranges: GradeRange[] = [
      { grade: 'B', min_score: 80 },
      { grade: 'C', min_score: 70 },
    ];
    expect(calculateLetterGrade(85, ranges)).toBe('B');
  });

  it('treats an explicit is_active: true as active', () => {
    const ranges: GradeRange[] = [
      { grade: 'B', min_score: 80, is_active: true },
      { grade: 'C', min_score: 70 },
    ];
    expect(calculateLetterGrade(85, ranges)).toBe('B');
  });

  it('honours the camelCase isActive alias', () => {
    const ranges: GradeRange[] = [
      { letter: 'A', minScore: 90, isActive: false },
      { letter: 'B', minScore: 80 },
    ];
    expect(calculateLetterGrade(95, ranges)).toBe('B');
  });

  it('excludes retired bands from the below-all-minima floor', () => {
    // 10% is under every configured minimum, so the floor applies — and the
    // floor must be the lowest ACTIVE band, not the retired bottom one.
    const ranges: GradeRange[] = [
      { grade: 'D', min_score: 60 },
      { grade: 'F', min_score: 0, is_active: false },
    ];
    expect(calculateLetterGrade(10, ranges)).toBe('D');
  });

  it('falls back to the default ladder when EVERY band is retired', () => {
    const ranges: GradeRange[] = [
      { grade: 'DIST', min_score: 80, is_active: false },
      { grade: 'PASS', min_score: 50, is_active: false },
    ];
    // Not 'DIST' — a switched-off letter must never be stamped on a grade.
    expect(calculateLetterGrade(95, ranges)).toBe('A');
    expect(calculateLetterGrade(30, ranges)).toBe('F');
  });

  it('still uses the default ladder with no scale configured', () => {
    expect(calculateLetterGrade(85, null)).toBe('B');
    expect(calculateLetterGrade(85, [])).toBe('B');
    expect(calculateLetterGrade(85)).toBe('B');
  });
});
