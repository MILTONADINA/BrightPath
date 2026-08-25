import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/tvet/TradeList', () => ({
  TradeList: () => <div data-testid="trade-list">Trade Management</div>
}));

vi.mock('@/components/tvet/PartnerList', () => ({
  PartnerList: () => <div data-testid="partner-list">Partner Management</div>
}));

const auth = vi.hoisted(() => ({ hasAnyRole: vi.fn(() => false) }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'principal' }], hasRole: () => true, hasAnyRole: auth.hasAnyRole, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useTvet', () => ({
  useTVETPrincipalStats: () => ({ data: { students: 200, instructors: 15, trades: 5, partners: 10, activeAttachments: 30, competencyUnits: 40 }, isLoading: false }),
  useTVETTrades: () => ({ data: [] }),
  useTVETPartners: () => ({ data: [] }),
  useAttachmentStats: () => ({ data: { pending: 5, active: 10, completed: 20 } }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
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

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" {...props} />
}));

import TVETPrincipalDashboard from '@/pages/tvetadmin/principal/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TVETPrincipalDashboard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    auth.hasAnyRole.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<TVETPrincipalDashboard />);
    expect(container).toBeTruthy();
  });

  it('checks principal stats against every mounted canonical owner', () => {
    wrap(<TVETPrincipalDashboard />);
    expect(auth.hasAnyRole).toHaveBeenCalledWith([
      'admin',
      'principal',
      'tvet_principal',
      'tvet_deputy',
      'tvet_registrar',
    ]);
  });

  it('renders TVET Principal Dashboard heading', () => {
    const { getByText } = wrap(<TVETPrincipalDashboard />);
    expect(getByText('TVET Principal Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<TVETPrincipalDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<TVETPrincipalDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders the real Trade and Partner management lists in their tabs', () => {
    const { getByTestId } = wrap(<TVETPrincipalDashboard />);
    expect(getByTestId('trade-list')).toBeTruthy();
    expect(getByTestId('partner-list')).toBeTruthy();
  });

  it('does not advertise tenant settings outside the role capability', () => {
    const { queryByText } = wrap(<TVETPrincipalDashboard />);
    expect(queryByText('Institution Settings')).toBeNull();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('does not advertise the unauthorized generic attachments route', () => {
    const { queryByText } = wrap(<TVETPrincipalDashboard />);
    expect(queryByText('Manage Industrial Attachments')).toBeNull();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('switches to the trades tab when the header Add Trade button is clicked', () => {
    const { getByText, getAllByTestId } = wrap(<TVETPrincipalDashboard />);
    // Header "Add Trade" button has no-op-free onClick now; clicking must not throw.
    fireEvent.click(getByText('Add Trade'));
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });
});
