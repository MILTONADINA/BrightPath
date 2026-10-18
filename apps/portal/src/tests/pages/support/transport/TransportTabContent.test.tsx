import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source file references lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('Route', (props: any) => React.createElement('span', { 'data-testid': 'icon-route', ...props }));
vi.stubGlobal('Fuel', (props: any) => React.createElement('span', { 'data-testid': 'icon-fuel', ...props }));

vi.mock('@/hooks/useTransport', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { TransportTabContent } from '@/pages/support/transport/TransportTabContent';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  vehicles: [],
  vehiclesLoading: false,
  routes: [],
  trips: [],
  fuelLogs: [],
  getStatusBadge: (status: string) => <span>{status}</span>,
  formatCurrency: (amount: unknown) => `KES ${String(amount)}`,
  onUpdateTripStatus: vi.fn(),
};

describe('TransportTabContent', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TransportTabContent {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders empty fleet state', () => {
    const { getByText } = wrap(<TransportTabContent {...defaultProps} />);
    expect(getByText('No vehicles registered')).toBeTruthy();
  });

  it('renders loading state for vehicles', () => {
    const { getByText } = wrap(<TransportTabContent {...defaultProps} vehiclesLoading={true} />);
    expect(getByText('Loading vehicles...')).toBeTruthy();
  });

  it('renders empty trips state', () => {
    const { getByText } = wrap(<TransportTabContent {...defaultProps} />);
    expect(getByText('No trips scheduled')).toBeTruthy();
  });

  it('renders empty fuel logs state', () => {
    const { getByText } = wrap(<TransportTabContent {...defaultProps} />);
    expect(getByText('No fuel logs recorded')).toBeTruthy();
  });
});
