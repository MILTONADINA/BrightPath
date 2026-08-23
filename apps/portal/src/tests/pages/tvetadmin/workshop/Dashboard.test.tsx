import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const readState = vi.hoisted(() => ({
  statsError: null as unknown,
  equipmentError: null as unknown,
  refetchStats: vi.fn(),
  refetchEquipment: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'workshop' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useTvet', () => ({
  useTVETWorkshopStats: () => ({ data: { total: 10, available: 6, inUse: 3, maintenance: 1, needsRepair: 0 }, isLoading: false, error: readState.statsError, refetch: readState.refetchStats }),
  useTVETEquipment: () => ({ data: [], isLoading: false, error: readState.equipmentError, refetch: readState.refetchEquipment }),
  useLogEquipmentMaintenance: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
}));

vi.mock('@/pages/tvetadmin/workshop/EquipmentTab', () => ({
  EquipmentTab: (props: any) => <div data-testid="equipmenttab">{props.searchTerm}</div>
}));

vi.mock('@/pages/tvetadmin/workshop/WorkshopTabs', () => ({
  MaintenanceTab: (props: any) => <div data-testid="maintenancetab" />,
  UsageTab: () => <div data-testid="usagetab" />,
  SafetyTab: () => <div data-testid="safetytab" />,
  MaintenanceDialog: (props: any) => props.open ? <div data-testid="maintenancedialog" /> : null,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import WorkshopSupervisorDashboard from '@/pages/tvetadmin/workshop/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('WorkshopSupervisorDashboard', () => {
  beforeEach(() => {
    readState.statsError = null;
    readState.equipmentError = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<WorkshopSupervisorDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Workshop Supervisor Dashboard heading', () => {
    const { getByText } = wrap(<WorkshopSupervisorDashboard />);
    expect(getByText('Workshop Supervisor Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<WorkshopSupervisorDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<WorkshopSupervisorDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders EquipmentTab', () => {
    const { getByTestId } = wrap(<WorkshopSupervisorDashboard />);
    expect(getByTestId('equipmenttab')).toBeTruthy();
  });

  it.each([
    ['statsError', 'workshop statistics'],
    ['equipmentError', 'equipment inventory'],
  ] as const)('renders a retryable error when %s fails', (field) => {
    readState[field] = new Error(`${field} unavailable`);
    const { getByTestId, queryByText } = wrap(<WorkshopSupervisorDashboard />);
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Total Equipment')).toBeNull();
  });
});
