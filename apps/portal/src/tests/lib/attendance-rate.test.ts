import { describe, it, expect } from 'vitest';
import { attendanceRate } from '@/lib/attendance-rate';

/**
 * The parent and student attendance pages each carried their own
 * `((present + late) / total)`, while the authoritative backend definition
 * (AttendanceStatsService.getStudentStats) is `present / total`. Every other
 * surface renders the backend's number verbatim, so the SAME child's
 * attendance read one percentage on the parent dashboard and a higher one on
 * the child-attendance page a click away.
 */
describe('attendanceRate', () => {
  it('REGRESSION: matches the backend — late is NOT present', () => {
    // 7 present, 2 late, 1 absent. The old client formula said 90%.
    expect(attendanceRate(7, 10)).toBe(70);
  });

  it('is 100 when every session was attended', () => {
    expect(attendanceRate(10, 10)).toBe(100);
  });

  it('rounds to the nearest whole percent, like every other surface', () => {
    expect(attendanceRate(2, 3)).toBe(67);
  });

  it('is 0 — not NaN — when there are no sessions', () => {
    expect(attendanceRate(0, 0)).toBe(0);
    expect(attendanceRate(5, 0)).toBe(0);
  });

  it('refuses non-finite input rather than rendering NaN%', () => {
    expect(attendanceRate(Number.NaN, 10)).toBe(0);
    expect(attendanceRate(1, Number.NaN)).toBe(0);
    expect(attendanceRate(1, -5)).toBe(0);
  });
});
