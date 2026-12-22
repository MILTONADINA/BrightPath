import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Row = { date?: string; status: string };

const api = vi.hoisted(() => ({
  fetchRows: vi.fn<(studentId: string, from: string | undefined, to: string | undefined) => Promise<Row[]>>(),
}));

vi.mock('@/lib/api/student-portal/attendance-pages', () => ({
  fetchAllStudentAttendanceRows: api.fetchRows,
}));

import { AttendanceCalendar } from '@/components/attendance/AttendanceCalendar';

function renderIt(studentId = 'stu-1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><AttendanceCalendar studentId={studentId} /></QueryClientProvider>);
}

function dayCell(day: string): HTMLElement {
  const cell = screen.getAllByRole('gridcell').find((c) => c.textContent === day && !c.className.includes('outside'));
  if (!cell) throw new Error(`no day ${day}`);
  return cell;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
  api.fetchRows.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AttendanceCalendar', () => {
  it('shows the status legend and a progress indicator while the month loads', () => {
    api.fetchRows.mockReturnValue(new Promise<Row[]>(() => undefined));
    renderIt();
    expect(screen.getByText('Attendance Calendar')).toBeInTheDocument();
    ['Present', 'Absent', 'Late', 'Excused', 'Half day'].forEach((s) => expect(screen.getByText(s)).toBeInTheDocument());
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).toBeNull();
  });

  it('requests the selected student’s records for the whole current month', async () => {
    api.fetchRows.mockResolvedValue([]);
    renderIt('stu-42');
    await waitFor(() => expect(api.fetchRows).toHaveBeenCalledWith('stu-42', '2026-03-01', '2026-03-31'));
    expect(await screen.findByRole('grid')).toBeInTheDocument();
  });

  it('marks each day with the class for its recorded status and leaves unrecorded days unmarked', async () => {
    api.fetchRows.mockResolvedValue([
      { date: '2026-03-02', status: 'present' },
      { date: '2026-03-03', status: 'absent' },
      { date: '2026-03-04', status: 'late' },
      { date: '2026-03-05', status: 'half_day' },
      { status: 'present' },
    ]);
    renderIt();
    await screen.findByRole('grid');
    await waitFor(() => expect(dayCell('2').className).toContain('bg-success/20'));
    expect(dayCell('3').className).toContain('bg-destructive/20');
    expect(dayCell('4').className).toContain('bg-warning/20');
    expect(dayCell('5').className).toContain('attendance-half-day');
    expect(dayCell('6').className).not.toMatch(/bg-success|bg-destructive|bg-warning|attendance-half-day/);
  });

  it('navigating to the next month requests that month’s date range', async () => {
    api.fetchRows.mockResolvedValue([]);
    renderIt();
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('button', { name: /next month/i }));
    await waitFor(() => expect(api.fetchRows).toHaveBeenLastCalledWith('stu-1', '2026-04-01', '2026-04-30'));
  });

  it('shows the error state with a retry that re-reads, instead of an unmarked calendar', async () => {
    api.fetchRows.mockRejectedValueOnce(new Error('records read failed'));
    renderIt();
    expect(await screen.findByText('Attendance calendar unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).toBeNull();
    api.fetchRows.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('grid')).toBeInTheDocument();
    expect(api.fetchRows).toHaveBeenCalledTimes(2);
  });

  it('does not query when no student is selected', () => {
    renderIt('');
    expect(api.fetchRows).not.toHaveBeenCalled();
  });
});
