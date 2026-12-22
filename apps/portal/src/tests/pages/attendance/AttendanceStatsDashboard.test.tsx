import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

interface Stats {
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
  attendanceRate: number | null;
}

const state = vi.hoisted(() => ({
  hasRole: true,
  query: { data: undefined as Stats | undefined, isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useSchoolWideAttendanceAccess', () => ({
  useHasSchoolWideAttendanceRole: () => state.hasRole,
}));

vi.mock('@/hooks/useAttendanceStats', () => ({
  useSchoolAttendanceStats: () => state.query,
}));

import AttendanceStatsDashboard from '@/pages/attendance/AttendanceStatsDashboard';

describe('AttendanceStatsDashboard', () => {
  beforeEach(() => {
    state.hasRole = true;
    state.query = { data: undefined, isLoading: false, error: null };
  });

  it('shows the leadership-only notice instead of figures for a non-leadership role', () => {
    state.hasRole = false;
    render(<AttendanceStatsDashboard />);
    expect(screen.getByRole('status')).toHaveTextContent('School-wide attendance figures are for school leadership only.');
    expect(screen.queryByRole('list', { name: 'School attendance totals' })).not.toBeInTheDocument();
  });

  it('shows a labelled loading indicator while stats load', () => {
    state.query = { data: undefined, isLoading: true, error: null };
    render(<AttendanceStatsDashboard />);
    expect(screen.getByRole('progressbar', { name: 'Loading attendance statistics' })).toBeInTheDocument();
  });

  it('shows the failure title when the stats query errors', () => {
    state.query = { data: undefined, isLoading: false, error: new Error('boom') };
    render(<AttendanceStatsDashboard />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
  });

  it('renders each count tile and the formatted attendance rate', () => {
    state.query = {
      data: { present: 80, absent: 10, late: 6, excused: 4, total: 100, attendanceRate: 86.25 },
      isLoading: false,
      error: null,
    };
    render(<AttendanceStatsDashboard />);
    const tiles = within(screen.getByRole('list', { name: 'School attendance totals' })).getAllByRole('listitem');
    expect(tiles.map((t) => t.textContent)).toEqual(['Total Records100', 'Present80', 'Absent10', 'Late6', 'Excused4']);
    expect(screen.getByText('86.3%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Attendance rate 86.3 percent' })).toBeInTheDocument();
  });

  it('shows "No data" rather than 0% when no entries are marked', () => {
    state.query = {
      data: { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: null },
      isLoading: false,
      error: null,
    };
    render(<AttendanceStatsDashboard />);
    expect(screen.getByText('No data')).toBeInTheDocument();
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
  });
});
