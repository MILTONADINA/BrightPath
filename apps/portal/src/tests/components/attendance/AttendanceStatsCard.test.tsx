import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AttendanceStatsCard } from '@/components/attendance/AttendanceStatsCard';

type Counts = { total: number; present: number; absent: number; late: number; excused: number };

function renderIt(c: Counts) {
  return render(
    <AttendanceStatsCard
      totalSessions={c.total}
      presentCount={c.present}
      absentCount={c.absent}
      lateCount={c.late}
      excusedCount={c.excused}
    />,
  );
}

function tileValue(label: string): HTMLElement {
  const value = screen.getByText(label, { selector: 'p' }).nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`no value for ${label}`);
  return value;
}

describe('AttendanceStatsCard', () => {
  it('shows the attendance rate as present over total, with the matching progress value and sentence', () => {
    renderIt({ total: 40, present: 30, absent: 6, late: 3, excused: 1 });
    expect(screen.getByText('Attendance Overview')).toBeInTheDocument();
    expect(screen.getByText('75.0%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByText('30 out of 40 sessions attended')).toBeInTheDocument();
  });

  it('shows each status count in its own labelled tile', () => {
    renderIt({ total: 40, present: 30, absent: 6, late: 3, excused: 1 });
    expect(tileValue('Present')).toHaveTextContent(/^30$/);
    expect(tileValue('Absent')).toHaveTextContent(/^6$/);
    expect(tileValue('Late')).toHaveTextContent(/^3$/);
    expect(tileValue('Excused')).toHaveTextContent(/^1$/);
  });

  it('labels a rate of 90% or more as Excellent Attendance', () => {
    renderIt({ total: 10, present: 9, absent: 1, late: 0, excused: 0 });
    expect(screen.getByText('90.0%')).toBeInTheDocument();
    expect(screen.getByText('Excellent Attendance')).toBeInTheDocument();
  });

  it('labels a rate from 75% up to 90% as Good Attendance', () => {
    renderIt({ total: 100, present: 89, absent: 11, late: 0, excused: 0 });
    expect(screen.getByText('Good Attendance')).toBeInTheDocument();
    expect(screen.queryByText('Excellent Attendance')).toBeNull();
  });

  it('raises an Attendance Alert below 75%', () => {
    renderIt({ total: 100, present: 74, absent: 26, late: 0, excused: 0 });
    expect(screen.getByText('74.0%')).toBeInTheDocument();
    expect(screen.getByText('Attendance Alert')).toBeInTheDocument();
  });
});
