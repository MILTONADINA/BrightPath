import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import {
  TicketsTab,
  DevicesTab,
  NetworkTab,
  SecurityTab,
} from '@/pages/support/it/ITTabContent';
import {
  getStatusBadge,
  getPriorityBadge,
  getCategoryIcon,
} from '@/pages/support/it/ITTabContent.helpers';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleTicket = {
  id: 'tick-0001-0001',
  title: 'WiFi Down in Lab',
  category: 'network',
  priority: 'high',
  status: 'open',
  created_at: '2026-04-01T09:00:00Z',
};

const sampleDevice = {
  id: 'd1',
  name: 'MacBook Pro',
  type: 'laptop',
  status: 'active',
  asset_tag: 'IT-002',
  assigned_to: 'Mary',
  location: 'Office',
};

describe('TicketsTab', () => {
  it('renders loading state', () => {
    const { getByText } = wrap(
      <TicketsTab tickets={undefined} ticketsLoading={true} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Loading tickets...')).toBeTruthy();
  });

  it('renders empty state when no tickets', () => {
    const { getByText } = wrap(
      <TicketsTab tickets={[]} ticketsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('No open tickets')).toBeTruthy();
  });

  it('renders ticket title', () => {
    const { getByText } = wrap(
      <TicketsTab tickets={[sampleTicket]} ticketsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('WiFi Down in Lab')).toBeTruthy();
  });

  it('renders Start Work button for open ticket', () => {
    const { getByText } = wrap(
      <TicketsTab tickets={[sampleTicket]} ticketsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Start Work')).toBeTruthy();
  });
});

describe('DevicesTab', () => {
  it('renders empty state when no devices', () => {
    const { getByText } = wrap(<DevicesTab devices={[]} />);
    expect(getByText('No devices registered')).toBeTruthy();
  });

  it('renders device name', () => {
    const { getByText } = wrap(<DevicesTab devices={[sampleDevice]} />);
    expect(getByText('MacBook Pro')).toBeTruthy();
  });

  it('renders device asset tag', () => {
    const { getByText } = wrap(<DevicesTab devices={[sampleDevice]} />);
    expect(getByText(/IT-002/)).toBeTruthy();
  });
});

describe('NetworkTab', () => {
  // The four "Main Internet / Backup Line / Staff WiFi / Student WiFi" cards
  // were a literal array: permanently "online", with fixed speeds, uptimes and
  // client counts, identical on every tenant. BrightPath collects no link
  // telemetry, so the honest render is the DevicesTab empty state.
  it('REGRESSION: reports no monitoring rather than four invented links', () => {
    const { getByText, getByTestId, queryByText } = wrap(<NetworkTab />);
    expect(getByText('Network Status')).toBeTruthy();
    expect(getByTestId('network-empty')).toBeTruthy();
    expect(queryByText('Main Internet')).toBeNull();
    expect(queryByText('Student WiFi')).toBeNull();
    expect(document.body.textContent).not.toContain('99.9%');
  });
});

describe('SecurityTab', () => {
  // Five rows, every one carrying `ok: true`, so the green tick was hard-coded
  // — including "Last Backup: Today 03:00 AM". A tick that cannot go red is
  // worse than no tick: an IT officer reading "Firewall: Active" does not check.
  it('REGRESSION: states no posture data rather than five green ticks', () => {
    const { getByText, getByTestId, queryByText } = wrap(<SecurityTab />);
    expect(getByText('Security Overview')).toBeTruthy();
    expect(getByTestId('security-posture-empty')).toBeTruthy();
    expect(queryByText('Firewall')).toBeNull();
    expect(queryByText('Up to date')).toBeNull();
    expect(document.body.textContent).not.toContain('Today 03:00 AM');
    expect(queryByText('Security Audit')).toBeNull();
    expect(queryByText('Threat Alerts')).toBeNull();
    expect(queryByText('Access Logs')).toBeNull();
  });
});

describe('helper functions', () => {
  it('getStatusBadge returns element for resolved', () => {
    const { getByText } = render(<>{getStatusBadge('resolved')}</>);
    expect(getByText('Resolved')).toBeTruthy();
  });

  it('getPriorityBadge returns element for critical', () => {
    const { getByText } = render(<>{getPriorityBadge('critical')}</>);
    expect(getByText('Critical')).toBeTruthy();
  });

  it('getCategoryIcon returns element', () => {
    const { container } = render(<>{getCategoryIcon('hardware')}</>);
    expect(container).toBeTruthy();
  });

  it('getCategoryIcon renders the server category without crashing', () => {
    // Regression: previously `server` referenced an undeclared ServerIcon
    // (declare const, no runtime binding) and threw a ReferenceError.
    const { container } = render(<>{getCategoryIcon('server')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('getCategoryIcon falls back to the default icon for unknown categories', () => {
    const { container } = render(<>{getCategoryIcon('unmapped')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });
});
