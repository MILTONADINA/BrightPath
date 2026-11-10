import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const attendanceFixture = vi.hoisted(() => ({
  classId: undefined as string | undefined,
  records: [] as any[],
  enrollments: [] as any[],
  enrollmentsError: null as unknown,
  attendanceError: null as unknown,
  tableProps: null as any,
  bulkApproved: false,
}));

vi.mock('@/pages/attendance-bulk-mark', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/attendance-bulk-mark')>()),
  isAttendanceBulkMarkingApproved: () => attendanceFixture.bulkApproved,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ classId: attendanceFixture.classId }), useSearchParams: () => [new URLSearchParams('date=2026-08-10'), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: () => ({ attendanceRecords: attendanceFixture.records, createAttendanceSession: vi.fn(), bulkUpsertAttendance: vi.fn(), isMarking: false, isUpserting: false, isLoading: false, error: attendanceFixture.attendanceError, refetch: vi.fn() })
}));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({
    data: attendanceFixture.enrollmentsError ? undefined : attendanceFixture.enrollments,
    isLoading: false,
    error: attendanceFixture.enrollmentsError,
    refetch: vi.fn(),
  })
}));

// Capture the options MarkAttendance passes into useAttendanceConflicts so we
// can assert the REAL offline queue is wired (regression for R4-01: a no-op
// queueOperation stub silently discarded offline attendance).
const capturedConflictOptions: { current: any } = { current: null };
vi.mock('@/hooks/useAttendanceConflicts', () => ({
  useAttendanceConflicts: (opts: any) => {
    capturedConflictOptions.current = opts;
    return { data: [], isLoading: false, error: null, conflictDialogOpen: false, conflictData: null, handleSave: vi.fn(), handleConflictResolution: vi.fn(), setConflictDialogOpen: vi.fn(), setSessionId: vi.fn() };
  }
}));

// The page is online-only (LB-18): it reads connectivity and forwards no queue.
vi.mock('@/hooks/useOffline', () => ({
  useNetworkStatus: () => ({ isOnline: false }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/attendance/ConflictResolutionDialog', () => ({
  ConflictResolutionDialog: ({ children, onResolve: _onResolve, conflictData: _conflictData, ...props }: any) => <div data-testid="conflictresolutiondialog" {...props}>{children}</div>
}));

vi.mock('@/pages/MarkAttendanceTable', () => ({
  AttendanceTable: (props: any) => {
    attendanceFixture.tableProps = props;
    return <div data-testid="AttendanceTable">{props.children || 'AttendanceTable'}</div>;
  },
  AttendanceStatsCards: (props: any) => <div data-testid="AttendanceStatsCards">{props.children || 'AttendanceStatsCards'}</div>
}));

import MarkAttendance from '@/pages/MarkAttendance';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MarkAttendance', () => {
  beforeEach(() => {
    attendanceFixture.classId = undefined;
    attendanceFixture.records = [];
    attendanceFixture.enrollments = [];
    attendanceFixture.enrollmentsError = null;
    attendanceFixture.attendanceError = null;
    attendanceFixture.tableProps = null;
    attendanceFixture.bulkApproved = false;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<MarkAttendance />);
    expect(container).toBeTruthy();
  });

  // LB-18: the page forwards connectivity to the conflict hook and no queue.
  it('forwards connectivity and no queue to useAttendanceConflicts', () => {
    wrap(<MarkAttendance />);
    expect(capturedConflictOptions.current).toBeTruthy();
    expect(capturedConflictOptions.current.isOnline).toBe(false);
    expect(capturedConflictOptions.current).not.toHaveProperty('queueOperation');
    expect(capturedConflictOptions.current).not.toHaveProperty('pendingCount');
  });

  // A roster read that FAILED (including the loader refusing a page whose
  // completeness the server would not state) must never render as "no students
  // enrolled": a teacher saving that register marks nobody, silently.
  it('renders a distinct roster-failure state instead of an empty class', () => {
    attendanceFixture.classId = 'class-1';
    attendanceFixture.enrollmentsError = new Error('Paginated response omitted authoritative page metadata');

    const { getByTestId, queryByText, getByText } = wrap(<MarkAttendance />);

    expect(getByTestId('alert')).toBeTruthy();
    expect(getByText(/roster could not be loaded/i)).toBeTruthy();
    expect(getByText(/Do not mark attendance from it/i)).toBeTruthy();
    expect(getByText(/Retry loading roster/i)).toBeTruthy();
    expect(queryByText(/No students enrolled in this class/i)).toBeNull();
    // No register to submit from.
    expect(attendanceFixture.tableProps).toBeNull();
  });

  it('blocks the register when existing attendance cannot be read', () => {
    attendanceFixture.classId = 'class-1';
    attendanceFixture.enrollments = [{ student_id: 'student-1' }];
    attendanceFixture.attendanceError = new Error('attendance service unavailable');

    const { getByText, queryByText } = wrap(<MarkAttendance />);

    expect(getByText(/existing marks are unknown/i)).toBeTruthy();
    expect(getByText(/Retry loading attendance/i)).toBeTruthy();
    expect(queryByText(/Save Attendance/i)).toBeNull();
    expect(attendanceFixture.tableProps).toBeNull();
  });

  it('hydrates a missing server mark as visibly unmarked, never present', async () => {
    attendanceFixture.classId = 'class-1';
    attendanceFixture.enrollments = [
      { student_id: 'student-1', class_sections: { name: 'Blue' } },
      { student_id: 'student-2', class_sections: { name: 'Blue' } },
    ];
    attendanceFixture.records = [{
      id: 'record-1',
      class_id: 'class-1',
      date: '2026-08-10T00:00:00.000Z',
      updated_at: '2026-08-10T08:00:00.000Z',
      attendance_entries: [{ student_id: 'student-1', status: 'absent' }],
    }];

    const { getByText } = wrap(<MarkAttendance />);

    await waitFor(() => {
      expect(attendanceFixture.tableProps.attendance['student-1'].status).toBe('absent');
      expect(attendanceFixture.tableProps.attendance['student-2'].status).toBe('unmarked');
      expect(capturedConflictOptions.current.studentIds).toEqual(['student-1', 'student-2']);
    });
    expect(getByText(/1 student is not marked/i)).toBeTruthy();
  });

  it('reuses and hydrates a canonical existing class/date attendance record', async () => {
    attendanceFixture.classId = 'class-1';
    attendanceFixture.enrollments = [{ student_id: 'student-1', class_sections: { name: 'Blue' } }];
    attendanceFixture.records = [
      {
        id: 'wrong-record',
        class_id: 'another-class',
        date: '2026-08-10T00:00:00.000Z',
        attendance_entries: [{ student_id: 'student-1', status: 'present', notes: 'wrong class' }],
      },
      {
        id: 'record-1',
        class_id: 'class-1',
        date: '2026-08-10T00:00:00.000Z',
        attendance_entries: [{
          id: 'entry-1',
          attendance_record_id: 'record-1',
          student_id: 'student-1',
          status: 'absent',
          notes: 'medical appointment',
        }],
      },
    ];
    expect(attendanceFixture.records).toHaveLength(2);
    expect(attendanceFixture.enrollments).toHaveLength(1);

    wrap(<MarkAttendance />);

    await waitFor(() => {
      expect(capturedConflictOptions.current.sessionId).toBe('record-1');
      expect(attendanceFixture.tableProps.attendance['student-1']).toEqual({
        status: 'absent',
        remarks: 'medical appointment',
      });
    });
  });

  // BP-ATTENDANCE-BULK-001 / BP-ATTENDANCE-BULK-AC-001: absent when disabled.
  it('renders no bulk-marking control when the school has not approved it', () => {
    attendanceFixture.classId = 'class-1';
    attendanceFixture.enrollments = [{ student_id: 'student-1', class_sections: { name: 'Blue' } }];

    const { queryByText } = wrap(<MarkAttendance />);

    expect(queryByText(/unmarked learners/)).toBeNull();
    expect(queryByText(/Mark All/i)).toBeNull();
  });

  // With approval: the scope is announced, marked learners are excluded, the
  // change is confirmed, and undo restores the draft before save (blocking save
  // until review).
  it('when approved, marks only unmarked learners after confirmation and can undo before save', async () => {
    attendanceFixture.bulkApproved = true;
    attendanceFixture.classId = 'class-1';
    attendanceFixture.enrollments = [
      { student_id: 'student-1', class_sections: { name: 'Blue' } },
      { student_id: 'student-2', class_sections: { name: 'Blue' } },
    ];
    attendanceFixture.records = [{
      id: 'record-1',
      class_id: 'class-1',
      date: '2026-08-10T00:00:00.000Z',
      updated_at: '2026-08-10T08:00:00.000Z',
      attendance_entries: [{ student_id: 'student-1', status: 'present' }],
    }];

    const { getByText, queryByText } = wrap(<MarkAttendance />);

    await waitFor(() => {
      expect(attendanceFixture.tableProps.attendance['student-2'].status).toBe('unmarked');
    });
    fireEvent.click(getByText('Mark the 1 unmarked learners absent'));
    expect(attendanceFixture.tableProps.attendance['student-2'].status).toBe('unmarked');
    fireEvent.click(getByText('Confirm bulk mark'));

    await waitFor(() => {
      expect(attendanceFixture.tableProps.attendance['student-2'].status).toBe('absent');
    });
    expect(attendanceFixture.tableProps.attendance['student-1'].status).toBe('present');
    expect(getByText(/Bulk-marked learners need review before you save/)).toBeTruthy();
    // The mocked Button renders a div, so the disabled state is read as an attribute.
    expect(getByText(/Save Attendance/).hasAttribute('disabled')).toBe(true);

    fireEvent.click(getByText('Undo bulk mark'));
    await waitFor(() => {
      expect(attendanceFixture.tableProps.attendance['student-2'].status).toBe('unmarked');
    });
    expect(attendanceFixture.tableProps.attendance['student-1'].status).toBe('present');
    expect(queryByText(/Bulk-marked learners need review before you save/)).toBeNull();
  });
});
