import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { attendanceTodayMock, reportStatsMock, scheduleMock, tenantTodayMock } = vi.hoisted(() => ({
  attendanceTodayMock: vi.fn((..._args: unknown[]) => ({ data: { total: 7, present: 5 }, isLoading: false, error: null, refetch: vi.fn() })),
  reportStatsMock: vi.fn((..._args: unknown[]) => ({ data: { completed: 3 } as { completed: number } | undefined, error: null as Error | null, refetch: vi.fn() })),
  scheduleMock: vi.fn((..._args: unknown[]) => ({ data: [{ time: '08:00', activity: 'API schedule marker', status: 'upcoming' }], isLoading: false, error: null, refetch: vi.fn() })),
  tenantTodayMock: vi.fn(() => '2026-08-21'),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }) }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));
vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePreprimary', () => ({
  useECDChildren: () => ({
    data: [
      { id: 'child-alpha', first_name: 'Zuri', last_name: 'Mwangi' },
      { id: 'child-beta', first_name: 'Tendai', last_name: 'Moyo' },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useDailyReportStats: (...args: unknown[]) => reportStatsMock(...args),
  useECDAttendanceToday: (...args: unknown[]) => attendanceTodayMock(...args),
  useECDSchedule: (...args: unknown[]) => scheduleMock(...args),
}));

// The Recent Activity card reads the tenant's daily reports; the real
// ECDRecentActivity component renders below so the feed's contents are asserted
// against what this hook returns.
vi.mock('@/hooks/useDailyReports', () => ({
  useTodaysReports: () => ({
    data: [
      {
        id: 'report-1',
        student_id: 'child-alpha',
        report_date: '2024-01-01',
        sent_to_parent: true,
        sent_at: '2024-01-01T08:00:00.000Z',
        created_at: '2024-01-01T07:30:00.000Z',
      },
    ],
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/pages/preprimary/ECDDailySchedule', () => ({
  ECDDailySchedule: ({ schedule }: any) => <div data-testid="ecd-daily-schedule">{schedule?.length} items</div>
}));

// Globals used directly in source without explicit import
(globalThis as any).Utensils = () => null;
(globalThis as any).Sunset = () => null;
(globalThis as any).Crown = () => null;

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="errorstate" onClick={retry}>{title}</button>
}));

vi.mock('date-fns', () => ({
  format: vi.fn(() => 'Monday, January 1, 2024'),
  formatDistanceToNow: vi.fn(() => 'about 1 hour ago'),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

import ECDDashboard from '@/pages/preprimary/ECDDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ECDDashboard', () => {
  it('INV-TRUTH-001: renders a report-stats outage instead of zero completed reports', () => {
    reportStatsMock.mockReturnValueOnce({ data: undefined, error: new Error('offline'), refetch: vi.fn() });
    const { getByTestId, queryByText } = wrap(<ECDDashboard />);
    expect(getByTestId('errorstate')).toBeTruthy();
    expect(queryByText('0 completed')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ECDDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders ECD Dashboard heading', () => {
    const { getByText } = wrap(<ECDDashboard />);
    expect(getByText('ECD Dashboard')).toBeTruthy();
  });

  it('INV-TIME-001: scopes all dashboard day reads to the tenant day', () => {
    attendanceTodayMock.mockClear();
    reportStatsMock.mockClear();
    scheduleMock.mockClear();
    tenantTodayMock.mockClear();
    wrap(<ECDDashboard />);

    expect(attendanceTodayMock).toHaveBeenCalledWith('2026-08-21');
    expect(reportStatsMock).toHaveBeenCalledWith('t1', '2026-08-21');
    expect(scheduleMock).toHaveBeenCalledWith('2026-08-21');
    expect(tenantTodayMock).toHaveBeenCalledWith('Pacific/Kiritimati');
  });

  it('renders exactly the API-backed operational status cards', () => {
    const { getByTestId } = wrap(<ECDDashboard />);
    const stats = within(getByTestId('ecd-operational-stats'));

    expect(stats.getAllByTestId('card')).toHaveLength(2);
    expect(stats.getByText('Children Present')).toBeTruthy();
    expect(stats.getByText('5/7')).toBeTruthy();
    expect(stats.getByText('Daily Reports')).toBeTruthy();
    expect(stats.getByText('3 completed')).toBeTruthy();
    expect(stats.getByText('4 pending')).toBeTruthy();
    expect(stats.queryByText('Meals Logged')).toBeNull();
    expect(stats.queryByText('Breakfast ✓')).toBeNull();
    expect(stats.queryByText('Nap Time')).toBeNull();
    expect(stats.queryByText('1:00 - 2:30 PM')).toBeNull();
  });

  it('renders quick actions', () => {
    const { getByText } = wrap(<ECDDashboard />);
    expect(getByText('Quick Actions')).toBeTruthy();
  });

  it('renders developmental domains tabs', () => {
    const { getByText } = wrap(<ECDDashboard />);
    expect(getByText('Developmental Domains')).toBeTruthy();
  });

  it('renders recent activity section', () => {
    const { getByText } = wrap(<ECDDashboard />);
    expect(getByText('Recent Activity')).toBeTruthy();
  });

  it('renders Create Daily Report link', () => {
    const { getByText } = wrap(<ECDDashboard />);
    expect(getByText('Create Daily Report')).toBeTruthy();
  });

  /**
   * `fetchECDSchedule` returns [] unconditionally (no schedule model exists),
   * and the page answered that with an eleven-row literal timetable —
   * "7:30 AM Arrival & Free Play" through "3:00 PM Story Time & Goodbye",
   * each badged Upcoming. It rendered on 100% of loads.
   */
  it('REGRESSION: passes the API schedule through and invents nothing', () => {
    const { getByTestId } = wrap(<ECDDashboard />);
    // The mocked hook returns exactly one row; the eleven-row literal is gone.
    expect(getByTestId('ecd-daily-schedule').textContent).toBe('1 items');
  });

  /**
   * The "Recent Activity" card mapped a four-element literal — Amara K.
   * "Achieved 'Counts to 5' milestone", Kwame O. "Had a great lunch today!",
   * Fatima M. "First successful potty use!", Blessing A. "Daily report sent to
   * parents" — with the same icons as genuine records, on every load, for every
   * tenant, including a nursery with nobody enrolled. No query fed it, so a
   * caregiver could read that a report had gone out and skip sending the real
   * one. The feed is now built from this tenant's daily reports.
   */
  it('REGRESSION: the activity feed shows the tenant\'s reports, not four invented children', () => {
    const { container, getByTestId } = wrap(<ECDDashboard />);

    for (const invented of ['Amara K.', 'Kwame O.', 'Fatima M.', 'Blessing A.']) {
      expect(container.textContent).not.toContain(invented);
    }
    expect(container.textContent).not.toContain('First successful potty use!');
    expect(container.textContent).not.toContain('Had a great lunch today!');
    expect(container.textContent).not.toContain('Achieved "Counts to 5" milestone');

    const feed = within(getByTestId('recent-activity-list'));
    expect(feed.getByText('Zuri Mwangi')).toBeTruthy();
    expect(feed.getByText('Daily report sent to parents')).toBeTruthy();
    // Exactly one report came back, so exactly one row may be rendered.
    expect(feed.getAllByText(/Daily report/)).toHaveLength(1);
  });

  /**
   * The Cognitive tab drew 75% / 50% / 67% bars from width literals under
   * "Track progress across key development areas". No query on this page
   * feeds that card.
   */
  it('REGRESSION: states no invented class-progress percentages', () => {
    const { container, getByTestId } = wrap(<ECDDashboard />);
    expect(getByTestId('cognitive-domain-note')).toBeTruthy();
    expect(container.textContent).not.toContain('75% class progress');
    expect(container.textContent).not.toContain('50% class progress');
    expect(container.textContent).not.toContain('67% class progress');
    expect(container.innerHTML).not.toContain('66.6667%');
  });
});
