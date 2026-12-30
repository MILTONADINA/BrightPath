import { describe, it, expect, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const supportMocks = vi.hoisted(() => ({
  useTickets: vi.fn((..._args: unknown[]) => ({
    data: [{
      id: 'ticket-1',
      tenant_id: 'tenant-1',
      tenant_name: 'Lakeview School',
      subject: 'Cannot sign in',
      description: 'The principal account is locked.',
      status: 'open',
      priority: 'high',
      created_at: '2026-07-31T00:00:00.000Z',
    }],
    isLoading: false,
    error: null,
  })),
  update: vi.fn(),
  tableProps: null as any,
}));

vi.mock('@/hooks/usePlatform', () => ({
  useSupportTickets: (...args: unknown[]) => supportMocks.useTickets(...args),
  useUpdateSupportTicket: () => ({ mutate: supportMocks.update, isPending: false }),
}));

vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: [], isLoading: false, error: null }),
  useSavePlatformSettingsArrayItem: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/SupportTicketStatsCards', () => ({
  SupportTicketStatsCards: (props: any) => <div data-testid="SupportTicketStatsCards">{props.children || 'SupportTicketStatsCards'}</div>
}));

vi.mock('@/pages/platform/SupportTicketTable', () => ({
  SupportTicketTable: (props: any) => {
    supportMocks.tableProps = props;
    return <div data-testid="SupportTicketTable">{props.children || 'SupportTicketTable'}</div>;
  }
}));

vi.mock('@/pages/platform/SupportTicketReplyDialog', () => ({
  SupportTicketReplyDialog: (props: any) => <div data-testid="SupportTicketReplyDialog">{props.children || 'SupportTicketReplyDialog'}</div>
}));

import SupportTicketsDashboard from '@/pages/platform/SupportTicketsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SupportTicketsDashboard', () => {
  it('shows the Support Tickets heading and requests all tickets unfiltered on first render', () => {
    supportMocks.useTickets.mockClear();
    const { getByRole, getByTestId } = wrap(<SupportTicketsDashboard />);
    expect(getByRole('heading', { level: 1, name: 'Support Tickets' })).toBeInTheDocument();
    expect(supportMocks.useTickets).toHaveBeenCalledWith(undefined, undefined);
    expect(getByTestId('SupportTicketTable')).toBeInTheDocument();
  });

  it('reads table-backed tickets and patches status through the real API hook', () => {
    wrap(<SupportTicketsDashboard />);

    expect(supportMocks.useTickets).toHaveBeenCalled();
    expect(supportMocks.tableProps.tickets[0]).toEqual(expect.objectContaining({
      id: 'ticket-1',
      description: 'The principal account is locked.',
    }));

    act(() => supportMocks.tableProps.onStatusUpdate('ticket-1', 'resolved'));
    expect(supportMocks.update).toHaveBeenCalledWith(
      { id: 'ticket-1', ticket: { status: 'resolved' } },
      expect.any(Object),
    );
  });
});
