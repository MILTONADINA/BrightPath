import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 'school-1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { dailyQuery, trendQuery } = vi.hoisted(() => ({
  dailyQuery: {
    data: { present: 42, absent: 8, late: 2, excused: 1, total: 53, attendanceRate: 79.2 },
    isLoading: false,
    error: null as Error | null,
  },
  trendQuery: {
    data: [] as Array<{ date: string; displayDate: string; attendanceRate: number; present: number; absent: number }> | undefined,
    isLoading: false,
    isError: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));
let requestedDate: string | undefined;

vi.mock('@/hooks/useAttendanceStats', () => ({
  useSchoolAttendanceStats: (date?: string) => {
    requestedDate = date;
    return dailyQuery;
  },
  useAttendanceTrends: () => trendQuery,
}));

const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tenant.timezone }, isLoading: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry, retryLabel }: any) => (
    <div role="alert">
      <span>{title}</span><span>{message}</span>
      {retry && <button onClick={retry}>{retryLabel}</button>}
    </div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  LineChart: ({ data, children }: any) => (
    <div data-testid="trend-chart">{data.map((point: any) => point.displayDate).join('|')}{children}</div>
  ),
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

import AttendanceReports from '@/pages/analytics/AttendanceReports';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttendanceReports', () => {
  beforeEach(() => {
    dailyQuery.data = { present: 42, absent: 8, late: 2, excused: 1, total: 53, attendanceRate: 79.2 };
    dailyQuery.isLoading = false;
    dailyQuery.error = null;
    trendQuery.data = [];
    trendQuery.isLoading = false;
    trendQuery.isError = false;
    trendQuery.error = null;
    trendQuery.refetch.mockReset();
    requestedDate = undefined;
    tenant.timezone = 'Africa/Nairobi';
  });

  afterEach(() => vi.useRealTimers());

  it('shows a retryable trend outage while preserving the successful daily summary', () => {
    trendQuery.data = undefined;
    trendQuery.isError = true;
    trendQuery.error = new Error('trend service offline');

    const { getByRole, getByText, queryByText } = wrap(<AttendanceReports />);

    expect(getByText('42')).toBeTruthy();
    expect(getByRole('alert').textContent).toContain('Attendance trend unavailable');
    expect(getByRole('alert').textContent).toContain('7-day trend could not be loaded');
    expect(queryByText('No attendance data available for the past 7 days')).toBeNull();
    fireEvent.click(getByText('Retry attendance trend'));
    expect(trendQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('preserves the genuine successful no-trend-data state', () => {
    const { getByText, queryByRole } = wrap(<AttendanceReports />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('No attendance data available for the past 7 days')).toBeTruthy();
  });

  it('preserves successful tagged trend content', () => {
    trendQuery.data = [{
      date: '2026-08-13',
      displayDate: 'TAGGED THURSDAY',
      attendanceRate: 80,
      present: 40,
      absent: 10,
    }];

    const { getByTestId, getByText, queryByRole } = wrap(<AttendanceReports />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByTestId('trend-chart').textContent).toContain('TAGGED THURSDAY');
    expect(getByText(/Average: 80%/)).toBeTruthy();
  });

  it('seeds the report filter from the tenant calendar day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    tenant.timezone = 'Pacific/Kiritimati';

    const { getByDisplayValue } = wrap(<AttendanceReports />);

    expect(getByDisplayValue('2026-08-22')).toBeTruthy();
    expect(requestedDate).toBe('2026-08-22');
  });
});
