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
});
