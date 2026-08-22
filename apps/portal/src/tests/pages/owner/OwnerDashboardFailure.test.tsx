/**
 * INV-TRUTH-001 regression guard for the Owner (Network) Dashboard.
 *
 * The stats read used to be swallowed into
 * `{ totalSchools: 0, totalStudents: 0, totalStaff: 0 }` and the schools read
 * into `[]`, so an outage rendered as "Managing 0 schools across your network"
 * plus a "No schools in your network yet" empty state — both indistinguishable
 * from the real thing.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, hasRole: () => true, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick, ...p }: any) => <button onClick={onClick} {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span {...p}>{children}</span> }));
vi.mock('@/components/ui/input', () => ({ Input: ({ onChange, value, ...p }: any) => <input onChange={onChange} value={value ?? ''} {...p} /> }));
vi.mock('@/components/shared/DataTable', () => ({ DataTable: () => <div data-testid="datatable" /> }));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title, description }: any) => <div><h1>{title}</h1><p>{description}</p></div> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="spinner" /> }));
vi.mock('@/components/owner/SuspendSchoolDialog', () => ({ SuspendSchoolDialog: () => <div /> }));
vi.mock('@/components/owner/OwnerStatsCards', () => ({
  OwnerOverviewCard: ({ totalSchools, totalStudents, totalStaff }: any) => (
    <div data-testid="overview">{`${totalSchools}/${totalStudents}/${totalStaff}`}</div>
  ),
  NetworkMetricsCard: () => <div data-testid="metrics-card" />,
}));

const hookState: Record<string, unknown> = {};
vi.mock('@/hooks/useOwnerDashboardData', () => ({
  useOwnerDashboardData: () => hookState,
}));

import OwnerDashboard from '@/pages/owner/OwnerDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const stats = { totalSchools: 4, totalStudents: 800, totalStaff: 60 };

beforeEach(() => {
  vi.clearAllMocks();
  Object.keys(hookState).forEach((k) => delete hookState[k]);
  Object.assign(hookState, {
    ownerContext: { organization_id: 'org1', organization_name: 'Bright Network' },
    networkStats: stats,
    statsError: null,
    retryStats: vi.fn(),
    subscription: null,
    schoolsList: [{ id: 's1', name: 'School A' }],
    schoolsError: null,
    retrySchools: vi.fn(),
    networkMetrics: null,
    metricsError: null,
    retryMetrics: vi.fn(),
    isLoading: false,
  });
});

describe('OwnerDashboard — failed reads are not an empty network', () => {
  it('renders a retry banner instead of zero totals when the stats read failed', () => {
    hookState.statsError = new Error('stats failed');
    hookState.networkStats = undefined;

    wrap(<OwnerDashboard />);

    expect(screen.getByText(/NOT a network of zero schools/i)).toBeTruthy();
    expect(screen.queryByTestId('overview')).toBeNull();
    expect(screen.queryByText(/Managing 0 schools/i)).toBeNull();
    expect(screen.getByText('Network size unavailable')).toBeTruthy();
  });

  it('retries the stats read from the banner', () => {
    const retryStats = vi.fn();
    hookState.statsError = new Error('stats failed');
    hookState.networkStats = undefined;
    hookState.retryStats = retryStats;

    wrap(<OwnerDashboard />);
    fireEvent.click(screen.getByText('Retry'));

    expect(retryStats).toHaveBeenCalledTimes(1);
  });

  it('does not claim "No schools in your network yet" when the schools read failed', () => {
    hookState.schoolsError = new Error('schools failed');
    hookState.schoolsList = undefined;

    wrap(<OwnerDashboard />);

    expect(screen.queryByText('No schools in your network yet')).toBeNull();
    expect(screen.getByText(/NOT an empty network/i)).toBeTruthy();
  });

  it('still renders real totals and the school table on a successful read', () => {
    wrap(<OwnerDashboard />);

    expect(screen.getByTestId('overview').textContent).toBe('4/800/60');
    expect(screen.getByText('Managing 4 schools across your network')).toBeTruthy();
    expect(screen.getByTestId('datatable')).toBeTruthy();
  });
});
