import { describe, it, expect } from 'vitest';
import {
  letterFromScale,
  computeSubjectPerformance,
  computeOverallStats,
} from '@/pages/student/gradeUtils';

const band = (
  grade: string,
  min_score: number,
  max_score: number,
  is_active?: boolean
) => ({ grade, min_score, max_score, points: 0, description: '', ...(is_active === undefined ? {} : { is_active }) });

// The tenant scale the backend would stamp with — deliberately NOT the
// A/A-/B+/B-… ladder this file used to hardcode.
const SCALE = [band('DIST', 80, 100), band('MERIT', 60, 79), band('PASS', 40, 59), band('FAIL', 0, 39)];

const grade = (subjectId: string, marks: number, max = 100) => ({
  id: `g-${subjectId}-${marks}`,
  marks_obtained: marks,
  subjects: { id: subjectId, name: `Subject ${subjectId}`, code: subjectId.toUpperCase() },
  assessments: { id: 'a1', name: 'Exam', type: 'exam', max_marks: max },
}) as never;

describe('letterFromScale', () => {
  it("uses the school's bands, not a built-in ladder", () => {
    expect(letterFromScale(85, SCALE)).toBe('DIST');
    expect(letterFromScale(65, SCALE)).toBe('MERIT');
    expect(letterFromScale(40, SCALE)).toBe('PASS');
  });

  it('falls to the lowest band below every lower bound', () => {
    expect(letterFromScale(5, SCALE)).toBe('FAIL');
  });

  // A band a school retired must not be awarded — the Flutter app already
  // honours this flag.
  it('excludes bands the tenant deactivated', () => {
    const withRetired = [band('LEGACY', 90, 100, false), ...SCALE];
    expect(letterFromScale(95, withRetired)).toBe('DIST');
  });

  // Bands persisted before the flag existed have no is_active key; dropping
  // them would erase the whole ladder for older tenants.
  it('treats a missing is_active as active', () => {
    expect(letterFromScale(95, [band('TOP', 90, 100)])).toBe('TOP');
  });

  // The whole point: with no scale the caller shows the percentage alone.
  // Returning an invented band here is what put two grading systems on one
  // screen.
  it('returns null rather than inventing a band when there is no scale', () => {
    expect(letterFromScale(85, [])).toBeNull();
    expect(letterFromScale(85, undefined)).toBeNull();
    expect(letterFromScale(85, null)).toBeNull();
  });

  it('ignores blank band labels', () => {
    expect(letterFromScale(95, [band('', 0, 100)])).toBeNull();
  });

  it('picks the highest matching band regardless of array order', () => {
    const shuffled = [band('PASS', 40, 59), band('DIST', 80, 100), band('MERIT', 60, 79)];
    expect(letterFromScale(85, shuffled)).toBe('DIST');
  });
});

describe('computeSubjectPerformance', () => {
  it('letters each subject average with the tenant scale', () => {
    const rows = computeSubjectPerformance([grade('s1', 90), grade('s1', 80)], SCALE);
    expect(rows).toHaveLength(1);
    expect(rows[0].average).toBe(85);
    expect(rows[0].letterGrade).toBe('DIST');
  });

  it('leaves the letter null when the tenant configured no scale', () => {
    const rows = computeSubjectPerformance([grade('s1', 90)], []);
    expect(rows[0].average).toBe(90);
    expect(rows[0].letterGrade).toBeNull();
  });

  it('weights the average by total marks available, not by row', () => {
    // 90/100 and 5/10 -> 95/110, not (90% + 50%)/2.
    const rows = computeSubjectPerformance([grade('s1', 90), grade('s1', 5, 10)], SCALE);
    expect(rows[0].average).toBe(86.4);
  });
});

describe('computeOverallStats', () => {
  it('letters the overall average with the tenant scale', () => {
    const perf = computeSubjectPerformance([grade('s1', 90), grade('s2', 50)], SCALE);
    const stats = computeOverallStats(perf, 2, SCALE);
    expect(stats.average).toBe(70);
    expect(stats.grade).toBe('MERIT');
    expect(stats.totalGrades).toBe(2);
  });

  it('reports no overall letter when there is no scale', () => {
    const perf = computeSubjectPerformance([grade('s1', 90)], []);
    expect(computeOverallStats(perf, 1, []).grade).toBeNull();
  });

  it('returns the N/A placeholder with no subjects at all', () => {
    expect(computeOverallStats([], 0, SCALE)).toEqual({
      average: 0,
      grade: 'N/A',
      totalGrades: 0,
    });
  });
});
