import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import {
  attendanceBadgeVariant,
  attendanceStatusLabel,
  getStatusIcon,
} from '@/pages/student/AttendanceCalendar.helpers';

describe('AttendanceCalendar.helpers', () => {
  it('maps each status to its badge variant', () => {
    expect(attendanceBadgeVariant('present')).toBe('default');
    expect(attendanceBadgeVariant('absent')).toBe('destructive');
    expect(attendanceBadgeVariant('late')).toBe('secondary');
    expect(attendanceBadgeVariant('half_day')).toBe('secondary');
    expect(attendanceBadgeVariant('excused')).toBe('outline');
  });

  it('labels half_day as "Half day" and leaves other statuses unchanged', () => {
    expect(attendanceStatusLabel('half_day')).toBe('Half day');
    expect(attendanceStatusLabel('late')).toBe('late');
  });

  it('renders a distinct icon per status and none for unknown', () => {
    const testId = (status: Parameters<typeof getStatusIcon>[0]) => {
      const { container } = render(<>{getStatusIcon(status)}</>);
      return container.querySelector('svg')?.getAttribute('data-testid') ?? null;
    };
    const ids = (['present', 'absent', 'late', 'excused', 'half_day'] as const).map(testId);
    expect(ids).toEqual([
      'CheckCircleIcon',
      'CancelIcon',
      'AccessTimeIcon',
      'ErrorIcon',
      'TimelapseIcon',
    ]);
    const { container } = render(<>{getStatusIcon('nope' as never)}</>);
    expect(container.querySelector('svg')).toBeNull();
  });
});
