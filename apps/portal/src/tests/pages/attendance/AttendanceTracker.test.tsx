import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const useAttendanceMock = vi.fn((..._args: unknown[]) => ({
  attendanceRecords: [{ id: 'r1', date: '2025-01-01', attendance_entries: [] }],
  pagination: { total: 26, page: 1, limit: 25, hasMore: true },
  isLoading: false,
  isPending: false,
  // Feature 41 FR-005: a rows array was returned, so the page is proven.
  listComplete: true,
  refetch: vi.fn(),
  error: null,
}));

vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: (...args: unknown[]) => useAttendanceMock(...args),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import AttendanceTracker from '@/pages/attendance/AttendanceTracker';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttendanceTracker', () => {
  it('requests page 1 of 25 unfiltered and shows the returned session with the server total', () => {
    const { getByText } = wrap(<AttendanceTracker />);

    expect(useAttendanceMock).toHaveBeenCalledWith({
      classId: undefined,
      date: undefined,
      page: 1,
      limit: 25,
    });
    expect(getByText('Attendance Records')).toBeInTheDocument();
    expect(getByText('Showing 1 of 26 sessions (page 1)')).toBeInTheDocument();
    expect(getByText('Jan 1, 2025')).toBeInTheDocument();
  });

  it('requests the next server page instead of hiding later sessions', () => {
    const { getByRole } = wrap(<AttendanceTracker />);

    fireEvent.click(getByRole('button', { name: 'Next page' }));

    expect(useAttendanceMock).toHaveBeenLastCalledWith({
      classId: undefined,
      date: undefined,
      page: 2,
      limit: 25,
    });
  });
});
