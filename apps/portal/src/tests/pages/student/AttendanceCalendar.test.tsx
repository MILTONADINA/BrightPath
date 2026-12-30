import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {}
}));

import { AttendanceCalendar } from '@/pages/student/AttendanceCalendar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const selectedMonth = new Date(2025, 3, 1); // April 2025
const calendarDays = Array.from({ length: 30 }, (_, i) => new Date(2025, 3, i + 1));

describe('AttendanceCalendar', () => {
  it('renders every day of the month and no status badge when there are no records', () => {
    const { getByText, queryAllByTestId } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
      />
    );
    expect(getByText('1')).toBeInTheDocument();
    expect(getByText('30')).toBeInTheDocument();
    expect(queryAllByTestId('badge')).toHaveLength(0);
  });

  it('renders the month header', () => {
    const { getByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
      />
    );
    expect(getByText(/April 2025/)).toBeTruthy();
  });

  it('renders day headers', () => {
    const { getByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
      />
    );
    expect(getByText('Mon')).toBeTruthy();
    expect(getByText('Fri')).toBeTruthy();
  });

  it('badges only the day that has a record, with its status label', () => {
    const records = [
      { id: '1', date: '2025-04-02', status: 'present' as const, student_id: 's1' }
    ];
    const { getAllByTestId, getByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={records}
      />
    );
    const badges = getAllByTestId('badge');
    expect(badges).toHaveLength(1);
    expect(badges[0]).toHaveTextContent('present');
    // The badge sits in the 2 April cell.
    expect(getByText('2').closest('div')?.parentElement).toContainElement(badges[0]);
  });

  it('labels a half_day record\'s badge "Half day", not the raw enum', () => {
    const records = [
      { id: '1', date: '2025-04-02', status: 'half_day' as const, student_id: 's1' }
    ];
    const { getAllByTestId, queryByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={records}
      />
    );
    const badges = getAllByTestId('badge');
    expect(badges).toHaveLength(1);
    expect(badges[0].textContent).toBe('Half day');
    expect(queryByText('half_day')).toBeNull();
  });

  it('renders the month grid with no badges while attendanceRecords is undefined', () => {
    const { getByText, queryAllByTestId } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={undefined}
      />
    );
    expect(getByText(/April 2025/)).toBeInTheDocument();
    expect(getByText('15')).toBeInTheDocument();
    expect(queryAllByTestId('badge')).toHaveLength(0);
  });

  it('renders legend', () => {
    const { getByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
      />
    );
    expect(getByText('Present')).toBeTruthy();
    expect(getByText('Absent')).toBeTruthy();
  });

  it('lists Half day in the legend even when there are no records', () => {
    const { getByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
      />
    );
    expect(getByText('Half day')).toBeTruthy();
  });

  it('paints every legend dot with a resolvable theme colour, Half day distinct', () => {
    const { getByText } = wrap(
      <AttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
      />
    );
    const dotColour = (label: string) => {
      const dot = getByText(label).previousElementSibling;
      expect(dot).not.toBeNull();
      return getComputedStyle(dot as Element).backgroundColor;
    };
    const colours = ['Present', 'Absent', 'Late', 'Excused', 'Half day'].map(dotColour);
    colours.forEach((c) => expect(['', 'transparent', 'rgba(0, 0, 0, 0)']).not.toContain(c));
    expect(new Set(colours).size).toBe(colours.length);
  });
});
