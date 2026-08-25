import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const clinicReads = vi.hoisted(() => ({
  visits: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  stats: { data: { totalVisits: 0, referrals: 0, byComplaint: {} }, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  students: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  visitsHook: vi.fn(),
  statsHook: vi.fn(),
}));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useClinicVisits: (params: unknown) => {
    clinicReads.visitsHook(params);
    return clinicReads.visits;
  },
  useClinicStatistics: (startDate: string, endDate: string) => {
    clinicReads.statsHook(startDate, endDate);
    return clinicReads.stats;
  },
}));

vi.mock('@/hooks/useStudents', () => ({ useStudents: () => clinicReads.students }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'UTC' }, isLoading: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div>{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/health/RecordClinicVisitDialog', () => ({
  RecordClinicVisitDialog: (props: any) => <div data-testid="RecordClinicVisitDialog">{props.children || 'RecordClinicVisitDialog'}</div>
}));

vi.mock('@/components/health/RecordImmunizationDialog', () => ({
  RecordImmunizationDialog: (props: any) => <div data-testid="RecordImmunizationDialog">{props.children || 'RecordImmunizationDialog'}</div>
}));

import { ClinicManagementPage } from '@/components/health/ClinicManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ClinicManagementPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clinicReads.visits = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    clinicReads.stats = { data: { totalVisits: 0, referrals: 0, byComplaint: {} }, isLoading: false, error: null, refetch: vi.fn() };
    clinicReads.students = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  });

  it('renders ClinicManagementPage without crashing', () => {
    const { container } = wrap(<ClinicManagementPage />);
    expect(container).toBeTruthy();
  });

  it('requests an exact tenant-calendar 30-day interval for rows and statistics', () => {
    wrap(<ClinicManagementPage />);
    const params = clinicReads.visitsHook.mock.calls[0][0];
    expect(params.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const start = new Date(`${params.startDate}T00:00:00Z`);
    const end = new Date(`${params.endDate}T00:00:00Z`);
    expect((end.getTime() - start.getTime()) / 86_400_000).toBe(29);
    expect(clinicReads.statsHook).toHaveBeenCalledWith(params.startDate, params.endDate);
  });

  it('renders authoritative 101-row statistics without treating page one as total', () => {
    clinicReads.visits.data = Array.from({ length: 101 }, (_, index) => ({
      id: `v${index}`,
      student_id: 's1',
      visit_date: '2026-08-24',
      visit_time: '09:00',
      complaint: 'Checkup',
      return_to_class: true,
    }));
    clinicReads.stats.data = { totalVisits: 101, referrals: 4, byComplaint: {} };
    clinicReads.students.data = [{ id: 's1', first_name: 'Ada', last_name: 'Obi' }];
    wrap(<ClinicManagementPage />);
    expect(screen.getAllByText('101').length).toBeGreaterThan(0);
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('renders and retries a clinical read error before any zero dashboard', () => {
    clinicReads.visits.error = new Error('clinic unavailable');
    wrap(<ClinicManagementPage />);
    expect(screen.getByText('Clinic records unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Total Visits (30 days)')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(clinicReads.visits.refetch).toHaveBeenCalledTimes(1);
    expect(clinicReads.stats.refetch).toHaveBeenCalledTimes(1);
    expect(clinicReads.students.refetch).toHaveBeenCalledTimes(1);
  });
});
