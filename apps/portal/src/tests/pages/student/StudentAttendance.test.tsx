import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const getStudentProfile = vi.fn();
const getAttendanceRecords = vi.fn();
vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {
    getStudentProfile: (...a: unknown[]) => getStudentProfile(...a),
    getAttendanceRecords: (...a: unknown[]) => getAttendanceRecords(...a),
  },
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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: () => <div data-testid="error-state">error-state</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/pages/student/AttendanceCalendar', () => ({
  AttendanceCalendar: (props: any) => <div data-testid="AttendanceCalendar">{props.children || 'AttendanceCalendar'}</div>,
  getStatusIcon: (props: any) => <div data-testid="getStatusIcon">{props.children || 'getStatusIcon'}</div>
}));

import StudentAttendance from '@/pages/student/StudentAttendance';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('StudentAttendance', () => {
  beforeEach(() => {
    getStudentProfile.mockReset();
    getAttendanceRecords.mockReset();
    getStudentProfile.mockResolvedValue({ id: 's1' });
    getAttendanceRecords.mockResolvedValue([]);
  });

  it('shows the empty-month message when the student genuinely has no records', async () => {
    wrap(<StudentAttendance />);
    await waitFor(() =>
      expect(screen.getByText(/No attendance records found/)).toBeInTheDocument(),
    );
  });

  // Regression: neither query's `error` was read, so a failure fell through to
  // the all-zero `stats` seed and the page published a fabricated
  // "Attendance Rate 0%" plus "No attendance records found for this month" —
  // indistinguishable, to the student, from a real 0% month.
  it('shows a retryable error instead of a fabricated 0% when the records request fails', async () => {
    getAttendanceRecords.mockRejectedValue(new Error('gateway down'));
    wrap(<StudentAttendance />);
    await waitFor(() =>
      expect(screen.getByTestId('error-state')).toBeInTheDocument(),
    );
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText(/No attendance records found/)).toBeNull();
  });

  it('shows a retryable error when the student profile lookup fails', async () => {
    getStudentProfile.mockRejectedValue(new Error('gateway down'));
    wrap(<StudentAttendance />);
    await waitFor(() =>
      expect(screen.getByTestId('error-state')).toBeInTheDocument(),
    );
    expect(screen.queryByText(/Student profile not found/)).toBeNull();
  });

  it('renders detailed records from the { status, date } endpoint shape (no check-in/notes UI)', async () => {
    getStudentProfile.mockResolvedValue({ id: 's1' });
    getAttendanceRecords.mockResolvedValue([
      { status: 'present', date: '2026-07-06' },
      { status: 'absent', date: '2026-07-07' },
    ]);
    wrap(<StudentAttendance />);
    await waitFor(() =>
      expect(screen.getByText(/Monday, July 6, 2026/)).toBeInTheDocument(),
    );
    // Status badge renders; the removed check-in UI must not appear.
    expect(screen.getAllByTestId('badge').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Check-in:/)).not.toBeInTheDocument();
    expect(screen.getByText('Day-by-day attendance status')).toBeInTheDocument();
  });
});
