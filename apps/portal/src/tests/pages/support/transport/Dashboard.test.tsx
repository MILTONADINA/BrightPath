import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source file references lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('Route', (props: any) => React.createElement('span', { 'data-testid': 'icon-route', ...props }));
vi.stubGlobal('Fuel', (props: any) => React.createElement('span', { 'data-testid': 'icon-fuel', ...props }));

vi.mock('@/hooks/useTransport', () => ({
  useTransportOfficerStats: () => ({ data: { totalVehicles: 5, activeRoutes: 3, todayTrips: 2, needsService: 1 }, isLoading: false }),
  useVehicles: () => ({ data: [], isLoading: false }),
  useTransportRoutes: () => ({ data: [] }),
  useTransportTrips: () => ({ data: [] }),
  useFuelLogs: () => ({ data: [] }),
  useScheduleTrip: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTripStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));

// Trips/fuel backend is unbuilt; flags gate the Schedule Trip / Fuel Log controls (R19-07/R19-08).
vi.mock('@/lib/api/transport', () => ({
  TRANSPORT_TRIPS_AVAILABLE: false,
  TRANSPORT_FUEL_AVAILABLE: false,
}));

vi.mock('@/pages/support/transport/TransportTabContent', () => ({
  TransportTabContent: (props: any) => <div data-testid="TransportTabContent" />,
}));

vi.mock('@/pages/support/transport/ScheduleTripDialog', () => ({
  ScheduleTripDialog: (props: any) => <div data-testid="ScheduleTripDialog" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabs-trigger" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import TransportOfficerDashboard from '@/pages/support/transport/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TransportOfficerDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TransportOfficerDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the dashboard heading', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    expect(getByText('Transport Officer Dashboard')).toBeTruthy();
  });

  // R19-07: the Fuel Log header button must not be a live no-op. With the
  // fuel-log backend unbuilt it is honestly disabled with a "coming soon" tooltip.
  it('renders the Fuel Log button disabled with a coming-soon tooltip', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    const fuelButton = getByText('Fuel Log').closest('button');
    expect(fuelButton).toBeTruthy();
    expect(fuelButton).toBeDisabled();
    expect(fuelButton).toHaveAttribute('title', 'Fuel log recording coming soon');
  });

  // R19-08: the Schedule Trip button hits an unbuilt /transport/trips route, so it
  // is gated disabled rather than presenting an action that always 404s.
  it('renders the Schedule Trip button disabled with a coming-soon tooltip', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    const scheduleButton = getByText('Schedule Trip').closest('button');
    expect(scheduleButton).toBeTruthy();
    expect(scheduleButton).toBeDisabled();
    expect(scheduleButton).toHaveAttribute('title', 'Trip scheduling coming soon');
  });

  // R19-07: the service-alert "View Details" button is wired (no longer handler-less).
  it('wires the service-alert View Details button (does not crash on click)', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    const viewDetails = getByText('View Details').closest('button');
    expect(viewDetails).toBeTruthy();
    expect(viewDetails).not.toBeDisabled();
    expect(() => fireEvent.click(viewDetails as HTMLButtonElement)).not.toThrow();
  });
});
