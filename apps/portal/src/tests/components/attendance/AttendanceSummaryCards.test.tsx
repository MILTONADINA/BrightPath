import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceWeeklySummary: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { AttendanceSummaryCards } from '@/components/attendance/AttendanceSummaryCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement, client: QueryClient = qc) => render(
  <QueryClientProvider client={client}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttendanceSummaryCards', () => {
  it('shows four skeleton cards and no values while the weekly summary is pending', async () => {
    const { fetchAttendanceWeeklySummary } = await import('@/lib/api/attendance');
    vi.mocked(fetchAttendanceWeeklySummary).mockReturnValueOnce(new Promise(() => undefined));

    wrap(<AttendanceSummaryCards />, new QueryClient({ defaultOptions: { queries: { retry: false } } }));

    expect(screen.getAllByTestId('skeleton')).toHaveLength(4);
    expect(fetchAttendanceWeeklySummary).toHaveBeenCalledWith();
    expect(screen.queryByText('Attendance Rate')).not.toBeInTheDocument();
    expect(screen.queryByText('Unavailable')).not.toBeInTheDocument();
  });

  it('reports the weekly summary as unavailable instead of a measured 0% week', async () => {
    const { fetchAttendanceWeeklySummary } = await import('@/lib/api/attendance');
    vi.mocked(fetchAttendanceWeeklySummary).mockRejectedValueOnce(
      new Error('weekly summary unavailable'),
    );

    wrap(<AttendanceSummaryCards />, new QueryClient({ defaultOptions: { queries: { retry: false } } }));

    await waitFor(() => expect(screen.getAllByText('Unavailable').length).toBe(4));
    expect(screen.getAllByText('Unable to load').length).toBe(4);
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText('This week')).not.toBeInTheDocument();
  });

  it('renders measured values when the weekly summary read succeeds', async () => {
    const { fetchAttendanceWeeklySummary } = await import('@/lib/api/attendance');
    vi.mocked(fetchAttendanceWeeklySummary).mockResolvedValueOnce({
      attendanceRate: 94,
      totalPresent: 470,
      totalAbsent: 30,
      totalLate: 12,
    } as never);

    wrap(<AttendanceSummaryCards />, new QueryClient({ defaultOptions: { queries: { retry: false } } }));

    expect(await screen.findByText('94%')).toBeInTheDocument();
    expect(screen.getByText('470')).toBeInTheDocument();
    expect(screen.queryByText('Unable to load')).not.toBeInTheDocument();
  });
});
