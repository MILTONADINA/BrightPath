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
  records: [] as Array<Record<string, string>>,
  visits: [] as Array<Record<string, string>>,
  recordsError: null as Error | null,
  visitsError: null as Error | null,
  refetchRecords: vi.fn(),
  refetchVisits: vi.fn(),
}));

vi.mock('@/hooks/useMedicalRecords', () => ({
  useMedicalRecords: () => ({ data: state.records, isLoading: false, error: state.recordsError, refetch: state.refetchRecords })
}));

vi.mock('@/hooks/useClinicVisits', () => ({
  useClinicVisits: () => ({ data: state.visits, isLoading: false, error: state.visitsError, refetch: state.refetchVisits })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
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
    state.records = [];
    state.visits = [];
    state.recordsError = null;
    state.visitsError = null;
    state.refetchRecords.mockReset();
    state.refetchVisits.mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it('renders without crashing', () => {
    const { container } = wrap(<NurseDashboard />);
    expect(container).toBeTruthy();
  });

  it('counts visits by the stored tenant calendar day, never a UTC prefix', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T22:30:00.000Z'));
    state.visits = [
      { id: 'tenant-today', visit_date: '2026-08-22', created_at: '2026-08-21T22:25:00Z' },
      { id: 'tenant-yesterday', visit_date: '2026-08-21', created_at: '2026-08-21T10:00:00Z' },
    ];

    const { getByText } = wrap(<NurseDashboard />);

    // R121-34 — INV-TIME-001: only the canonical visit_date is a school day.
    expect(getByText('Visits Today').closest('[data-testid="card"]')).toHaveTextContent('1');
  });

  it('renders recent activity from the successful visits read', () => {
    state.visits = [{ id: 'visit-1', visit_date: '2026-08-22', complaint: 'Headache' }];
    wrap(<NurseDashboard />);
    expect(screen.getByText('Headache')).toBeTruthy();
    expect(screen.queryByText('No recent visits recorded')).toBeNull();
  });

  it('renders a retryable error instead of zero clinical facts on outage', () => {
    state.recordsError = new Error('records unavailable');
    wrap(<NurseDashboard />);

    expect(screen.getByText('Failed to load clinic dashboard')).toBeTruthy();
    expect(screen.queryByText('Total Medical Records')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetchRecords).toHaveBeenCalledTimes(1);
    expect(state.refetchVisits).toHaveBeenCalledTimes(1);
  });
});
