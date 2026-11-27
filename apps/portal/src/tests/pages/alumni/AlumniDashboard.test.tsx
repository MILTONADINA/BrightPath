import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/pages/alumni/AlumniTabContent', () => ({
  AlumniDirectory: (props: any) => <div data-testid="AlumniDirectory">{props.children || 'AlumniDirectory'}</div>,
  DonationsTable: (props: any) => <div data-testid="DonationsTable">{props.children || 'DonationsTable'}</div>,
  AlumniEvents: (props: any) => <div data-testid="AlumniEvents">{props.children || 'AlumniEvents'}</div>,
  CareerNetworkList: (props: any) => <div data-testid="CareerNetworkList">{props.children || 'CareerNetworkList'}</div>
}));

vi.mock('@/pages/alumni/AlumniDialogs', () => ({
  RecordDonationDialog: (props: any) => <div data-testid="RecordDonationDialog">{props.children || 'RecordDonationDialog'}</div>,
  CreateAlumniEventDialog: (props: any) => <div data-testid="CreateAlumniEventDialog">{props.children || 'CreateAlumniEventDialog'}</div>
}));

// No record data has loaded: every record count must read "Not reported",
// never a zero placeholder (feature 49 FR-002).
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: () => ({ data: undefined }),
  useAlumniDonations: () => ({ data: undefined }),
  useAlumniDonationStats: () => ({ data: undefined }),
  useAlumniEvents: () => ({ data: undefined }),
  useAlumniStatistics: () => ({ data: undefined }),
}));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { AlumniDashboardPage } from '@/pages/alumni/AlumniDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AlumniDashboardPage', () => {
  it('renders AlumniDashboardPage without crashing', () => {
    const { container } = wrap(<AlumniDashboardPage />);
    expect(container).toBeTruthy();
  });

  it('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0726-AC-001 an alumni dashboard without an approved definition shows not measured and never a zero placeholder or a complete label', () => {
    wrap(<AlumniDashboardPage />);
    const section = screen.getByRole('region', { name: 'Alumni outcomes' });
    const tiles = within(section).getAllByTestId('alumni-metric-tile');
    expect(tiles.length).toBeGreaterThan(0);
    tiles.forEach((tile) => {
      expect(tile).toHaveAttribute('data-label', 'Not measured');
      expect(within(tile).getByText(/Not measured: no approved definition exists\./)).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Mentors: Not measured')).toBeInTheDocument();
    expect(screen.getByLabelText('Public profiles: Not measured')).toBeInTheDocument();
    // Never a "Complete" label without a denominator and nonresponse evidence.
    expect(screen.queryByText(/^Complete$/)).not.toBeInTheDocument();
    // Never a zero placeholder: unloaded counts read "Not reported", and no
    // currency is stamped that the backend did not report.
    expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/KES/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Not reported').length).toBeGreaterThan(0);
    // Administrative counts are Records, not Outcomes.
    expect(screen.getByText('Alumni records')).toBeInTheDocument();
  });
});
