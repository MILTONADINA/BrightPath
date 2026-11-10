/**
 * R120-20 — INV-TRUTH-001 (an error MUST NOT be rendered as data).
 *
 * StudentHome destructured only `data` from its secondary queries, so every
 * failed read was coerced into a legitimate-looking figure:
 *   - a failed /fees/summary printed "Outstanding Fees: None — All clear" to a
 *     student who owed money (`Number(feeSummary?.summary?.balance ?? 0)`),
 *   - a failed /attendance/stats printed "Attendance Rate 0%",
 *   - a failed timetable read printed "No classes scheduled for today".
 * These pin the honest rendering: an unavailable read shows an em dash / an
 * error state, and a genuine zero still shows as a zero.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({
  feeError: false,
  feeData: undefined as unknown,
  attendanceError: false,
  attendanceLoading: false,
  attendanceData: { present: 10, absent: 0, late: 0, excused: 0, total: 10, attendanceRate: 100 } as unknown,
  timetableError: false,
  gradesError: false,
  assignmentsError: false,
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Student' },
    user: { id: 'u1' }, roles: [{ role: 'student' }], hasRole: () => true,
    isLoading: false, tenantId: 't1', getCurrentTenantId: () => 't1',
  }),
}));

const ok = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn() });

vi.mock('@/hooks/useStudentPortal', () => ({
  useStudentProfile: () => ok({ id: 's1' }),
  useStudentCoursesCount: () => ok(4),
  useStudentRecentGrades: () => ({
    data: state.gradesError ? undefined : [],
    isLoading: state.attendanceLoading,
    isError: state.gradesError,
    error: state.gradesError ? new Error('503') : null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useTimetable', () => ({
  useStudentTimetable: () => ({
    data: state.timetableError ? undefined : [],
    isLoading: false,
    isError: state.timetableError,
    error: state.timetableError ? new Error('503') : null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useGrades', () => ({
  useStudentAssignments: () => ({
    data: state.assignmentsError ? undefined : [],
    isLoading: false,
    isError: state.assignmentsError,
    error: state.assignmentsError ? new Error('503') : null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useCommunication', () => ({ useStudentAnnouncements: () => ok([]) }));
vi.mock('@/hooks/useFees', () => ({
  useStudentFeeSummary: () => ({
    data: state.feeError ? undefined : state.feeData,
    isLoading: false,
    isError: state.feeError,
    error: state.feeError ? new Error('503') : null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useAttendanceStats', () => ({
  useStudentAttendanceStats: () => ({
    data: state.attendanceError ? undefined : state.attendanceData,
    isLoading: state.attendanceLoading,
    isError: state.attendanceError,
    error: state.attendanceError ? new Error('503') : null,
    refetch: vi.fn(),
  }),
}));

import StudentHome from '@/pages/student/StudentHome';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
};

describe('StudentHome outage rendering (R120-20)', () => {
  beforeEach(() => {
    state.feeError = false;
    state.feeData = { summary: { balance: 0, currencies: [] } };
    state.attendanceError = false;
    state.attendanceLoading = false;
    state.timetableError = false;
    state.gradesError = false;
    state.assignmentsError = false;
  });

  it('does NOT claim "None / All clear" when the fee summary read fails', () => {
    state.feeError = true;
    wrap(<StudentHome />);

    expect(screen.queryByText('All clear')).toBeNull();
    expect(screen.queryByText('None')).toBeNull();
    expect(screen.getByText('Balance unavailable')).toBeTruthy();
  });

  it('still shows "None / All clear" for a genuine zero balance', () => {
    state.feeData = { summary: { balance: 0, currencies: [] } };
    wrap(<StudentHome />);

    expect(screen.getByText('None')).toBeTruthy();
    expect(screen.getByText('All clear')).toBeTruthy();
    expect(screen.queryByText('Balance unavailable')).toBeNull();
  });

  it('renders the real balance when the summary loads', () => {
    state.feeData = { summary: { balance: 1500, currencies: ['KES'] } };
    wrap(<StudentHome />);

    expect(screen.getByText('KSh 1,500')).toBeTruthy();
    expect(screen.getByText('Payment required')).toBeTruthy();
  });

  it('uses the sole backend currency instead of defaulting the balance to KES', () => {
    state.feeData = { summary: { balance: '1500.00', currencies: ['NGN'] } };
    wrap(<StudentHome />);

    expect(screen.getByText('₦ 1,500')).toBeTruthy();
    expect(screen.queryByText('KSh 1,500')).toBeNull();
  });

  it('does not invent a denomination when the summary omits currency metadata', () => {
    state.feeData = { summary: { balance: '1500.00' } };
    wrap(<StudentHome />);

    expect(screen.getByText('Currency unavailable')).toBeTruthy();
    expect(screen.queryByText('KSh 1,500')).toBeNull();
  });

  it('does NOT claim "None / All clear" when a student owes in several currencies', () => {
    // FR-033: the backend nulls the scalar balance for mixed ledgers. That null
    // is not zero, so each owed currency must be shown from byCurrency.
    state.feeData = {
      summary: {
        balance: null,
        totalInvoiced: null,
        totalPaid: null,
        currencies: ['KES', 'USD'],
        byCurrency: [
          { currency: 'KES', totalInvoiced: '1500.00', totalPaid: '0.00', totalOutstanding: '1500.00' },
          { currency: 'USD', totalInvoiced: '20.00', totalPaid: '0.00', totalOutstanding: '20.00' },
        ],
      },
    };
    wrap(<StudentHome />);

    expect(screen.queryByText('None')).toBeNull();
    expect(screen.queryByText('All clear')).toBeNull();
    expect(screen.getByText('KSh 1,500')).toBeTruthy();
    expect(screen.getByText('Payment required in 2 currencies')).toBeTruthy();
  });

  it('shows only the owed currencies when a mixed ledger has one that is settled', () => {
    state.feeData = {
      summary: {
        balance: null,
        totalInvoiced: null,
        totalPaid: null,
        currencies: ['KES', 'USD'],
        byCurrency: [
          { currency: 'KES', totalInvoiced: '1500.00', totalPaid: '1500.00', totalOutstanding: '0.00' },
          { currency: 'USD', totalInvoiced: '20.00', totalPaid: '0.00', totalOutstanding: '20.00' },
        ],
      },
    };
    wrap(<StudentHome />);

    expect(screen.queryByText('None')).toBeNull();
    expect(screen.queryByText('KSh 0')).toBeNull();
    expect(screen.getByText('Payment required')).toBeTruthy();
  });

  it('keeps a true zero for an empty ledger, where the backend also sends a null balance', () => {
    state.feeData = {
      summary: { balance: null, totalInvoiced: null, totalPaid: null, currencies: [], byCurrency: [] },
    };
    wrap(<StudentHome />);

    expect(screen.getByText('None')).toBeTruthy();
    expect(screen.getByText('All clear')).toBeTruthy();
    expect(screen.queryByText('Balance unavailable')).toBeNull();
  });

  it('does NOT print "Attendance Rate 0%" when the attendance read fails', () => {
    state.attendanceError = true;
    wrap(<StudentHome />);

    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.getByText(/Attendance unavailable/i)).toBeTruthy();
  });

  it('does NOT print a zero attendance summary while the read is pending', () => {
    state.attendanceLoading = true;
    wrap(<StudentHome />);

    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText(/Attendance unavailable/i)).toBeNull();
  });

  it('does not invent zero attendance when a successful response has no measurement', () => {
    state.attendanceData = undefined;
    wrap(<StudentHome />);

    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.getByText(/Attendance unavailable/i)).toBeTruthy();
    state.attendanceData = { present: 10, absent: 0, late: 0, excused: 0, total: 10, attendanceRate: 100 };
  });

  // Same clause, swept across the page's other "No X yet" copy.
  it('does NOT print "No grades available yet" when the recent-grades read fails', () => {
    state.gradesError = true;
    wrap(<StudentHome />);

    expect(screen.queryByText(/No grades available yet/i)).toBeNull();
    expect(screen.getByText(/Grades unavailable/i)).toBeTruthy();
  });

  it('does NOT print "No assignments at this time" when the assignments read fails', () => {
    state.assignmentsError = true;
    wrap(<StudentHome />);

    expect(screen.queryByText(/No assignments at this time/i)).toBeNull();
    expect(screen.getByText(/Assignments unavailable/i)).toBeTruthy();
  });

  it('does NOT print "No classes scheduled for today" when the timetable read fails', () => {
    state.timetableError = true;
    wrap(<StudentHome />);

    expect(screen.queryByText(/No classes scheduled for today/i)).toBeNull();
    expect(screen.getByText(/couldn't load today's timetable/i)).toBeTruthy();
    // ...and the "Today's Classes" tile must not assert a count of 0.
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
  });
});
