import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Security data unavailable</button>,
}));

vi.mock('@/hooks/useSecurity', () => ({
  useSecurityStats: () => ({ data: { todayCheckIns: 5, onSite: 2, pendingPasses: 1, incidents: 0 }, isLoading: false, error: reads.error, refetch: reads.refetch }),
  useCurrentVisitors: () => ({ data: [], isLoading: false, error: reads.error, refetch: reads.refetch }),
  useGatePasses: () => ({ data: [], error: reads.error, refetch: reads.refetch }),
  useSecurityIncidents: () => ({ data: [], error: reads.error, refetch: reads.refetch }),
  useCheckInVisitor: () => ({ mutate: vi.fn(), isPending: false }),
  useCheckOutVisitor: () => ({ mutate: vi.fn(), isPending: false }),
  useProcessGatePass: () => ({ mutate: vi.fn(), isPending: false }),
  VISITOR_WRITE_AVAILABLE: true,
}));

vi.mock('@/pages/support/security/VisitorCheckInDialog', () => ({
  VisitorCheckInDialog: () => <div data-testid="VisitorCheckInDialog" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabs-trigger" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

import SecurityDashboard from '@/pages/support/security/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SecurityDashboard', () => {
  beforeEach(() => {
    reads.error = null;
    reads.refetch.mockClear();
  });

  it('renders a retryable outage instead of zero KPIs and empty security records', () => {
    reads.error = new Error('security offline');
    const { getByTestId, queryByText } = wrap(<SecurityDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText("Today's Check-ins")).toBeNull();
    expect(queryByText('No visitors currently on-site')).toBeNull();
  });

  it('shows the four security KPIs from useSecurityStats and the empty-record states', () => {
    const { getByText } = wrap(<SecurityDashboard />);
    const valueOf = (label: string) => getByText(label).closest('[data-testid="card"]')?.textContent;
    expect(valueOf("Today's Check-ins")).toContain('5');
    expect(valueOf('Currently On-site')).toContain('2');
    expect(valueOf('Pending Passes')).toContain('1');
    expect(valueOf('Incidents Today')).toContain('0');
    expect(getByText('No visitors currently on-site')).toBeTruthy();
    expect(getByText('No pending gate passes')).toBeTruthy();
    expect(getByText('No incidents reported')).toBeTruthy();
  });

  it('renders the dashboard heading', () => {
    const { getByText } = wrap(<SecurityDashboard />);
    expect(getByText('Security Dashboard')).toBeTruthy();
  });

  it('enables Check In Visitor when the registered write route is available', () => {
    const { getByText } = wrap(<SecurityDashboard />);
    const btn = getByText('Check In Visitor').closest('button');
    expect(btn).toBeTruthy();
    expect(btn).not.toBeDisabled();
  });

  // dead-ui: the Reports header button and the three Logs history buttons have no
  // backing route yet, so they must be disabled with a "coming soon" title rather
  // than rendering as enabled no-op affordances.
  it.each([
    ['Reports', 'Reports coming soon'],
    ['Visitor History', 'Visitor history coming soon'],
    ['Pass History', 'Pass history coming soon'],
    ['Incident Reports', 'Incident reports coming soon'],
  ])('disables the "%s" no-op button with a coming-soon title', (label, title) => {
    const { getByText } = wrap(<SecurityDashboard />);
    const btn = getByText(label).closest('button');
    expect(btn).toBeTruthy();
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', title);
  });
});
