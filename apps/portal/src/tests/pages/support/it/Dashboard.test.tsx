import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const createTicketMutate = vi.fn();
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>IT data unavailable</button>,
}));

vi.mock('@/hooks/useITSupport', () => ({
  useITStats: () => ({
    ...reads,
    data: { openTickets: 5, resolvedToday: 3, activeDevices: 42, criticalIssues: 0 },
    isLoading: false,
  }),
  useITTickets: () => ({
    ...reads,
    data: [
      {
        id: 'tick-0001-0001',
        title: 'Projector not working',
        category: 'hardware',
        priority: 'normal',
        status: 'open',
        created_at: '2026-04-01T09:00:00Z',
      },
    ],
    isLoading: false,
  }),
  useITDevices: () => ({
    ...reads,
    data: [
      { id: 'd1', name: 'Dell Laptop 01', type: 'laptop', status: 'active', asset_tag: 'IT-001', assigned_to: 'John', location: 'Lab 1' },
    ],
  }),
  useCreateITTicket: () => ({ mutate: createTicketMutate, isPending: false }),
  useUpdateITTicketStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/support/it/TicketDialog', () => ({
  TicketDialog: ({ open, onCreate }: any) =>
    open ? <button data-testid="ticket-dialog-create" onClick={onCreate}>create</button> : null,
}));

vi.mock('@/pages/support/it/ITTabContent', () => ({
  TicketsTab: ({ tickets }: any) => <div data-testid="tickets-tab">{tickets?.map((t: any) => <span key={t.id}>{t.title}</span>)}</div>,
  DevicesTab: ({ devices }: any) => <div data-testid="devices-tab">{devices?.map((d: any) => <span key={d.id}>{d.name}</span>)}</div>,
  NetworkTab: () => <div data-testid="network-tab">Network</div>,
  SecurityTab: () => <div data-testid="security-tab">Security</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

import ITSupportDashboard from '@/pages/support/it/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('ITSupportDashboard', () => {
  it('renders an outage instead of zero IT KPIs and empty device/ticket data', () => {
    reads.error = new Error('it offline');
    const { getByTestId, queryByText } = wrap(<ITSupportDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(3);
    expect(queryByText('Open Tickets')).toBeNull();
    expect(queryByText('Projector not working')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ITSupportDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<ITSupportDashboard />);
    expect(getByText('IT Support Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText } = wrap(<ITSupportDashboard />);
    expect(getByText('Open Tickets')).toBeTruthy();
    expect(getByText('Resolved Today')).toBeTruthy();
    expect(getByText('Active Devices')).toBeTruthy();
    expect(getByText('Critical Issues')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<ITSupportDashboard />);
    expect(getByTestId('tab-tickets')).toBeTruthy();
    expect(getByTestId('tab-devices')).toBeTruthy();
    expect(getByTestId('tab-network')).toBeTruthy();
    expect(getByTestId('tab-security')).toBeTruthy();
  });

  it('renders TicketsTab with data', () => {
    const { getByText } = wrap(<ITSupportDashboard />);
    expect(getByText('Projector not working')).toBeTruthy();
  });

  it('renders DevicesTab with data', () => {
    const { getByText } = wrap(<ITSupportDashboard />);
    expect(getByText('Dell Laptop 01')).toBeTruthy();
  });

  it('renders New Ticket button', () => {
    const { getByText } = wrap(<ITSupportDashboard />);
    expect(getByText('New Ticket')).toBeTruthy();
  });

  it('never sends requested_by — requester is the JWT user server-side (anti-spoof)', () => {
    createTicketMutate.mockClear();
    const { getByText, getByTestId } = wrap(<ITSupportDashboard />);
    fireEvent.click(getByText('New Ticket'));
    fireEvent.click(getByTestId('ticket-dialog-create'));
    expect(createTicketMutate).toHaveBeenCalledTimes(1);
    const payload = createTicketMutate.mock.calls[0][0];
    // requested_by is omitted entirely so the forbidNonWhitelisted backend
    // ValidationPipe accepts the POST (a populated value would 400).
    expect('requested_by' in payload).toBe(false);
  });

  it('does not show critical alert when criticalIssues is 0', () => {
    // The alert only appears when criticalIssues > 0; with 0 there is no alert card
    const { queryAllByText } = wrap(<ITSupportDashboard />);
    // "Critical Issues" stat label is present but not the alert banner text
    const matches = queryAllByText(/Critical Issue.*Open/);
    expect(matches.length).toBe(0);
  });
});
