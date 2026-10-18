import { describe, it, expect } from 'vitest';
import {
  counselorStats,
  recentSessions,
} from '@/pages/counselor/counselor-dashboard-stats';

/**
 * The Counselor Dashboard's four tiles were the literal
 * `{ totalSessions: 0, activeStudents: 0, upcomingSessions: 0,
 * welfareReports: 0 }`, written into the component — four zeros presented as
 * measurements, on a page whose data has been available from
 * GET /counseling/sessions and GET /counseling/welfare-records all along. A
 * counselor with a full caseload read "0 sessions this month".
 */
const NOW = new Date('2026-03-17T09:00:00.000Z');

const session = (over: Record<string, unknown> = {}) =>
  ({
    id: `s-${Math.round(Math.random() * 1e9)}`,
    student_id: 'stu-1',
    counselor_id: 'c-1',
    date: '2026-03-10T09:00:00.000Z',
    type: 'personal',
    status: 'completed',
    ...over,
  }) as never;

const welfare = (over: Record<string, unknown> = {}) =>
  ({
    id: 'w-1',
    student_id: 'stu-1',
    category: 'family',
    severity: 'low',
    description: 'x',
    status: 'open',
    reported_at: '2026-03-02T09:00:00.000Z',
    ...over,
  }) as never;

describe('counselorStats', () => {
  it('REGRESSION: counts this month’s sessions instead of reporting 0', () => {
    const stats = counselorStats(
      [
        session({ id: 'a', date: '2026-03-01T09:00:00.000Z' }),
        session({ id: 'b', date: '2026-03-30T09:00:00.000Z' }),
        // Last month — outside the window the tile claims.
        session({ id: 'c', date: '2026-02-28T09:00:00.000Z' }),
      ],
      [],
      NOW,
    );
    expect(stats.totalSessions).toBe(2);
  });

  it('counts a student as "in counseling" only while a session is open', () => {
    const stats = counselorStats(
      [
        session({ student_id: 'p1', status: 'scheduled' }),
        session({ student_id: 'p1', status: 'scheduled' }),
        session({ student_id: 'p2', status: 'completed' }),
        session({ student_id: 'p3', status: 'cancelled' }),
        session({ student_id: 'p4', status: 'no_show' }),
      ],
      [],
      NOW,
    );
    // Distinct students, open sessions only.
    expect(stats.activeStudents).toBe(1);
  });

  it('counts only scheduled sessions inside the next seven days', () => {
    const stats = counselorStats(
      [
        session({ status: 'scheduled', date: '2026-03-18T09:00:00.000Z' }),
        session({ status: 'scheduled', date: '2026-03-24T08:00:00.000Z' }),
        // Beyond the window.
        session({ status: 'scheduled', date: '2026-03-30T09:00:00.000Z' }),
        // In the past.
        session({ status: 'scheduled', date: '2026-03-01T09:00:00.000Z' }),
        // Not scheduled.
        session({ status: 'completed', date: '2026-03-18T09:00:00.000Z' }),
      ],
      [],
      NOW,
    );
    expect(stats.upcomingSessions).toBe(2);
  });

  it('counts welfare reports by reported_at, the field the wire sends', () => {
    const stats = counselorStats(
      [],
      [welfare(), welfare({ reported_at: '2026-01-04T09:00:00.000Z' })],
      NOW,
    );
    expect(stats.welfareReports).toBe(1);
  });

  it('is all zeros only when there really is nothing', () => {
    expect(counselorStats([], [], NOW)).toEqual({
      totalSessions: 0,
      activeStudents: 0,
      upcomingSessions: 0,
      welfareReports: 0,
    });
  });

  it('ignores an unparseable or missing date rather than throwing', () => {
    const stats = counselorStats(
      [session({ date: 'not-a-date' }), session({ date: undefined })],
      [welfare({ reported_at: undefined })],
      NOW,
    );
    expect(stats.totalSessions).toBe(0);
    expect(stats.welfareReports).toBe(0);
  });
});

describe('recentSessions', () => {
  it('returns the newest first and caps the list', () => {
    const out = recentSessions(
      [
        session({ id: 'old', date: '2026-01-01T09:00:00.000Z' }),
        session({ id: 'new', date: '2026-03-15T09:00:00.000Z' }),
        session({ id: 'mid', date: '2026-02-15T09:00:00.000Z' }),
      ],
      2,
    );
    expect(out.map((s) => s.id)).toEqual(['new', 'mid']);
  });

  it('drops rows with no date rather than sorting them arbitrarily', () => {
    expect(recentSessions([session({ id: 'x', date: '' })])).toEqual([]);
  });
});
