import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getStatusIcon, attendanceStatusLabel, attendanceBadgeVariant } from '@/pages/student/AttendanceCalendar.helpers';

describe('attendance calendar status helpers', () => {
  it('labels half day for display and leaves other statuses as their wire value', () => {
    expect(attendanceStatusLabel('half_day')).toBe('Half day');
    expect(attendanceStatusLabel('late')).toBe('late');
  });

  it('chooses the badge variant that matches the severity of each status', () => {
    expect(attendanceBadgeVariant('present')).toBe('default');
    expect(attendanceBadgeVariant('absent')).toBe('destructive');
    expect(attendanceBadgeVariant('late')).toBe('secondary');
    expect(attendanceBadgeVariant('excused')).toBe('outline');
  });

  it('renders a distinct icon for each recordable status', () => {
    const { container, unmount } = render(<>{getStatusIcon('absent')}</>);
    expect(container.querySelector('[data-testid="CancelIcon"]')).not.toBeNull();
    unmount();
    const half = render(<>{getStatusIcon('half_day')}</>);
    expect(half.container.querySelector('[data-testid="TimelapseIcon"]')).not.toBeNull();
    half.unmount();
    expect(screen.queryByTestId('CancelIcon')).toBeNull();
  });
});
