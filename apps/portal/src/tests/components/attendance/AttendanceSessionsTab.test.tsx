import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const useAttendanceSpy = vi.fn();
const attendanceState = vi.hoisted(() => ({ records: [] as any[] }));
vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: (...args: unknown[]) => {
    useAttendanceSpy(...args);
    return { attendanceRecords: attendanceState.records, isLoading: false, error: null, deleteAttendance: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() };
  }
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => <div data-testid="confirmationdialog" {...props}>{children}</div>
}));

import { AttendanceSessionsTab } from '@/components/attendance/AttendanceSessionsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttendanceSessionsTab', () => {
  it('renders AttendanceSessionsTab without crashing', () => {
    const { container } = wrap(<AttendanceSessionsTab />);
    expect(container).toBeTruthy();
  });

  it('passes the class filter through to useAttendance (default "all")', () => {
    useAttendanceSpy.mockClear();
    wrap(<AttendanceSessionsTab />);
    // The filter dropdown defaults to "all"; the hook's UUID guard drops it server-side.
    expect(useAttendanceSpy).toHaveBeenCalledWith({ classId: 'all' });
  });

  it('does not fabricate a type or consume the parent class id as a section id', () => {
    attendanceState.records = [{
      id: 'session-1',
      class_id: 'class-1',
      date: '2026-08-20',
      classes: { name: 'Form 1' },
      attendance_entries: [{ status: 'present' }],
    }];
    wrap(<AttendanceSessionsTab />);
    expect(screen.queryByText('Type')).toBeNull();
    expect(screen.queryByText('daily')).toBeNull();
    fireEvent.click(screen.getByLabelText('View attendance session'));
    expect(navigate).toHaveBeenCalledWith('/attendance/session/session-1');
  });
});
