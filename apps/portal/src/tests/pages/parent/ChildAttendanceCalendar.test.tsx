import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {}
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { ChildAttendanceCalendar } from '@/pages/parent/ChildAttendanceCalendar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const selectedMonth = new Date(2025, 0, 1); // Jan 2025
const calendarDays = Array.from({ length: 31 }, (_, i) => new Date(2025, 0, i + 1));

describe('ChildAttendanceCalendar', () => {
  it('titles the month and shows all 31 January days with no attendance badges when there are no records', () => {
    const { getByText, queryAllByTestId } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
        isLoading={false}
      />
    );
    expect(getByText('Attendance Calendar - January 2025')).toBeInTheDocument();
    expect(getByText('1')).toBeInTheDocument();
    expect(getByText('31')).toBeInTheDocument();
    expect(queryAllByTestId('badge')).toHaveLength(0);
    expect(queryAllByTestId('skeleton')).toHaveLength(0);
  });

  it('shows skeleton when loading', () => {
    const { getAllByTestId } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={undefined}
        isLoading={true}
      />
    );
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('shows day headers when not loading', () => {
    const { getByText } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
        isLoading={false}
      />
    );
    expect(getByText('Mon')).toBeTruthy();
    expect(getByText('Fri')).toBeTruthy();
  });

  it('shows legend when not loading', () => {
    const { getByText } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
        isLoading={false}
      />
    );
    expect(getByText('Present')).toBeTruthy();
    expect(getByText('Absent')).toBeTruthy();
  });

  it('shows attendance badge for a record', () => {
    const records = [{
      id: 'r1',
      date: '2025-01-02',
      status: 'present' as const,
      student_id: 's1',
      check_in_time: null,
      check_out_time: null,
      notes: null
    }];
    const { getAllByTestId } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={records}
        isLoading={false}
      />
    );
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('labels a half_day record\'s badge "Half day", not the raw enum', () => {
    const records = [{
      id: 'r2',
      date: '2025-01-03',
      status: 'half_day' as const,
      student_id: 's1',
      check_in_time: null,
      check_out_time: null,
      notes: null
    }];
    const { getAllByTestId, queryByText } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={records}
        isLoading={false}
      />
    );
    const badges = getAllByTestId('badge');
    expect(badges).toHaveLength(1);
    expect(badges[0].textContent).toBe('Half day');
    expect(queryByText('half_day')).toBeNull();
  });

  it('lists Half day in the legend even when there are no records', () => {
    const { getByText } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
        isLoading={false}
      />
    );
    expect(getByText('Half day')).toBeTruthy();
  });

  it('paints every legend dot with a resolvable theme colour, Half day distinct', () => {
    const { getByText } = wrap(
      <ChildAttendanceCalendar
        selectedMonth={selectedMonth}
        calendarDays={calendarDays}
        attendanceRecords={[]}
        isLoading={false}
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
