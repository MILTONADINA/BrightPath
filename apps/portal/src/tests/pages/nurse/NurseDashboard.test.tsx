import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const state = vi.hoisted(() => ({
  visits: [] as Array<Record<string, string>>,
  medicalStats: { totalRecords: 205, conditionsFlagged: 17, allergiesFlagged: 101 },
  visitStats: { totalVisits: 7 },
  medicalError: null as Error | null,
  visitStatsError: null as Error | null,
  visitsError: null as Error | null,
  configError: null as Error | null,
  refetchMedical: vi.fn(),
  refetchVisitStats: vi.fn(),
  refetchVisits: vi.fn(),
  refetchConfig: vi.fn(),
  requestedRange: [] as string[],
}));

vi.mock('@/hooks/useMedicalRecords', () => ({
  useMedicalRecordStatistics: () => ({ data: state.medicalStats, isLoading: false, error: state.medicalError, refetch: state.refetchMedical })
}));

vi.mock('@/hooks/useClinicVisits', () => ({
  useClinicVisits: () => ({ data: state.visits, isLoading: false, error: state.visitsError, refetch: state.refetchVisits }),
  useClinicVisitStatistics: (start: string, end: string) => {
    state.requestedRange = [start, end];
    return { data: state.visitStats, isLoading: false, error: state.visitStatsError, refetch: state.refetchVisitStats };
  },
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, error: state.configError, refetch: state.refetchConfig }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import NurseDashboard from '@/pages/nurse/NurseDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NurseDashboard', () => {
  beforeEach(() => {
    state.visits = [];
    state.medicalStats = { totalRecords: 205, conditionsFlagged: 17, allergiesFlagged: 101 };
    state.visitStats = { totalVisits: 7 };
    state.medicalError = null;
    state.visitStatsError = null;
    state.visitsError = null;
    state.configError = null;
    state.refetchMedical.mockReset();
    state.refetchVisitStats.mockReset();
    state.refetchVisits.mockReset();
    state.refetchConfig.mockReset();
    state.requestedRange = [];
  });

  afterEach(() => vi.useRealTimers());

  it('shows medical-record totals and the no-recent-visits empty state when the visits read is empty', () => {
    const { getByText } = wrap(<NurseDashboard />);
    expect(getByText('Total Medical Records').closest('[data-testid="card"]')).toHaveTextContent('205');
    expect(getByText('No recent visits recorded')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load clinic dashboard')).toBeNull();
  });

  it('requests the authoritative aggregate for the tenant calendar day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T22:30:00.000Z'));
    const { getByText } = wrap(<NurseDashboard />);

    expect(state.requestedRange).toEqual(['2026-08-22', '2026-08-22']);
    expect(getByText('Visits Today').closest('[data-testid="card"]')).toHaveTextContent('7');
    expect(getByText('Allergy Alerts').closest('[data-testid="card"]')).toHaveTextContent('101');
  });

  it('renders recent activity from the successful visits read', () => {
    state.visits = [{ id: 'visit-1', visit_date: '2026-08-22', complaint: 'Headache' }];
    wrap(<NurseDashboard />);
    expect(screen.getByText('Headache')).toBeTruthy();
    expect(screen.queryByText('No recent visits recorded')).toBeNull();
  });

  it('renders a retryable error instead of zero clinical facts on outage', () => {
    state.medicalError = new Error('records unavailable');
    wrap(<NurseDashboard />);

    expect(screen.getByText('Failed to load clinic dashboard')).toBeTruthy();
    expect(screen.queryByText('Total Medical Records')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetchMedical).toHaveBeenCalledTimes(1);
    expect(state.refetchVisitStats).toHaveBeenCalledTimes(1);
    expect(state.refetchVisits).toHaveBeenCalledTimes(1);
    expect(state.refetchConfig).toHaveBeenCalledTimes(1);
  });
});
