/**
 * US-41.3 (AC BP-UX-STATE-MODEL-AC-001) independent test on the Attendance
 * Tracker: a 500 on the list load shows the error state with retry and never
 * "No attendance records" or zero counts; a drifted envelope is not empty;
 * a revoked read locks before any record is shown.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AttendanceTracker from '../AttendanceTracker';
import { platformError } from './testHarness';

const refetch = vi.fn();
let hookState: Record<string, unknown> = {};
vi.mock('@/hooks/useAttendance', () => ({ useAttendance: () => hookState }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const base = {
  attendanceRecords: [],
  pagination: { total: 0, page: 1, limit: 25, hasMore: false },
  isPending: false,
  error: null,
  listComplete: true,
  refetch,
};
const panel = () => screen.getByTestId('view-state-panel');

describe('US-41.3 attendance tracker truthful states', () => {
  beforeEach(() => {
    refetch.mockReset();
    hookState = { ...base };
  });

  it('a 500 is an error with "Try again", never "No attendance records" or zero counts', () => {
    hookState = { ...base, error: platformError('INTERNAL.SERVER.ERROR'), listComplete: null };
    render(<AttendanceTracker />);
    expect(panel()).toHaveAttribute('data-state', 'error');
    expect(screen.queryByText(/No attendance records/)).toBeNull();
    expect(screen.queryByText('Entries on this page')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('a success without a rows array is not an empty list', () => {
    hookState = { ...base, listComplete: false };
    render(<AttendanceTracker />);
    expect(panel()).toHaveAttribute('data-state', 'error');
  });

  it('loading is not success-coloured and shows no counts', () => {
    hookState = { ...base, isPending: true, listComplete: null };
    render(<AttendanceTracker />);
    expect(panel()).toHaveAttribute('data-state', 'loading');
    expect(panel()).not.toHaveAttribute('data-tone', 'success');
    expect(screen.queryByText('Entries on this page')).toBeNull();
  });

  it('a complete empty page shows the truthful empty state', () => {
    render(<AttendanceTracker />);
    expect(screen.getAllByText('No attendance records for these filters').length).toBeGreaterThan(0);
  });

  it('a revoked read locks: no record content is mounted', () => {
    hookState = { ...base, error: platformError('AUTH.AUTHORITY.REVOKED'), listComplete: null };
    render(<AttendanceTracker />);
    expect(panel()).toHaveAttribute('data-state', 'locked_revoked');
    expect(screen.queryByText('Attendance Records')).toBeNull();
  });
});
