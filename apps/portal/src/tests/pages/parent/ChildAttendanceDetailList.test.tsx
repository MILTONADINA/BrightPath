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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import type { AttendanceRecord } from '@/lib/api/student-portal';
import { ChildAttendanceDetailList } from '@/pages/parent/ChildAttendanceDetailList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ChildAttendanceDetailList', () => {
  it('tells the parent there are no records this month, with no skeletons or rows', () => {
    const { getByText, queryByTestId } = wrap(
      <ChildAttendanceDetailList attendanceRecords={[]} isLoading={false} />
    );
    expect(getByText('Attendance Details')).toBeTruthy();
    expect(getByText('No attendance records found for this month.')).toBeTruthy();
    expect(queryByTestId('skeleton')).toBeNull();
    expect(queryByTestId('badge')).toBeNull();
  });

  it('shows skeletons when loading', () => {
    const { getAllByTestId } = wrap(
      <ChildAttendanceDetailList attendanceRecords={undefined} isLoading={true} />
    );
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('shows empty state alert when no records', () => {
    const { getByTestId } = wrap(
      <ChildAttendanceDetailList attendanceRecords={[]} isLoading={false} />
    );
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('shows empty state when records is undefined', () => {
    const { getByTestId } = wrap(
      <ChildAttendanceDetailList attendanceRecords={undefined} isLoading={false} />
    );
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('renders attendance records when provided', () => {
    const records = [
      { id: 'r1', date: '2025-01-10', status: 'present' as const, student_id: 's1', check_in_time: '08:00', check_out_time: '15:00', notes: 'On time' },
      { id: 'r2', date: '2025-01-11', status: 'absent' as const, student_id: 's1', check_in_time: null, check_out_time: null, notes: null }
    ];
    const { getAllByTestId } = wrap(
      <ChildAttendanceDetailList attendanceRecords={records} isLoading={false} />
    );
    expect(getAllByTestId('badge').length).toBe(2);
  });

  it('renders id-less records without duplicate-key warnings', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const records: AttendanceRecord[] = [
      { date: '2026-03-02', status: 'present' },
      { date: '2026-03-03', status: 'half_day' },
    ];
    const { getByText } = wrap(<ChildAttendanceDetailList attendanceRecords={records} isLoading={false} />);
    expect(getByText('Half day')).toBeTruthy();
    const keyWarnings = err.mock.calls.filter((c) => /same key|unique "key"/.test(String(c[0])));
    err.mockRestore();
    expect(keyWarnings).toHaveLength(0);
  });

  it('maps half_day to the secondary badge variant and excused to outline', () => {
    const records: AttendanceRecord[] = [
      { date: '2026-03-02', status: 'half_day' },
      { date: '2026-03-03', status: 'excused' },
    ];
    const { getAllByTestId } = wrap(<ChildAttendanceDetailList attendanceRecords={records} isLoading={false} />);
    const badges = getAllByTestId('badge');
    expect(badges.map((b) => b.getAttribute('variant'))).toEqual(['secondary', 'outline']);
  });

  it('keeps a row mounted when an earlier row is removed (key is not the array index)', () => {
    const a: AttendanceRecord = { date: '2026-03-02', status: 'present' };
    const b: AttendanceRecord = { date: '2026-03-03', status: 'late' };
    const view = wrap(<ChildAttendanceDetailList attendanceRecords={[a, b]} isLoading={false} />);
    const lateRow = view.getByText('late').closest('[class*="MuiBox"]');
    expect(lateRow).toBeTruthy();
    view.rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ChildAttendanceDetailList attendanceRecords={[{ ...b }]} isLoading={false} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const after = view.getByText('late').closest('[class*="MuiBox"]');
    expect(after).toBe(lateRow);
  });

  it('gives two same-day same-status entries distinct keys', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const records: AttendanceRecord[] = [
      { date: '2026-03-02', status: 'present' },
      { date: '2026-03-02', status: 'present' },
    ];
    const { getAllByTestId } = wrap(<ChildAttendanceDetailList attendanceRecords={records} isLoading={false} />);
    const keyWarnings = err.mock.calls.filter((c) => /same key|unique "key"/.test(String(c[0])));
    err.mockRestore();
    expect(getAllByTestId('badge')).toHaveLength(2);
    expect(keyWarnings).toHaveLength(0);
  });
});
