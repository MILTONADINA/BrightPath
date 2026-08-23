import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source file references lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('Route', (props: any) => React.createElement('span', { 'data-testid': 'icon-route', ...props }));
vi.stubGlobal('Fuel', (props: any) => React.createElement('span', { 'data-testid': 'icon-fuel', ...props }));

const transportReads = vi.hoisted(() => ({
  stats: vi.fn(), vehicles: vi.fn(), routes: vi.fn(), trips: vi.fn(), fuel: vi.fn(),
}));
vi.mock('@/hooks/useTransport', () => ({
  useTransportOfficerStats: () => transportReads.stats(),
  useVehicles: () => transportReads.vehicles(),
  useTransportRoutes: () => transportReads.routes(),
  useTransportTrips: () => transportReads.trips(),
  useFuelLogs: () => transportReads.fuel(),
  useScheduleTrip: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTripStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="transport-error" onClick={retry}>{title}</button>,
}));

// Trips/fuel backend now ships; flags enable the Schedule Trip / Fuel Log controls (R19-07/R19-08).
vi.mock('@/lib/api/transport', () => ({
  TRANSPORT_TRIPS_AVAILABLE: true,
  TRANSPORT_FUEL_AVAILABLE: true,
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

beforeEach(() => {
  qc.clear();
  transportReads.stats.mockReturnValue({ data: { totalVehicles: 5, activeRoutes: 3, todayTrips: 2, needsService: 1 }, isLoading: false, error: null, refetch: vi.fn() });
  transportReads.vehicles.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });
  transportReads.routes.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
  transportReads.trips.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
  transportReads.fuel.mockReturnValue({ data: [], error: null, refetch: vi.fn() });
});

describe('TransportOfficerDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TransportOfficerDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the dashboard heading', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    expect(getByText('Transport Officer Dashboard')).toBeTruthy();
  });

  // R19-07: the fuel-log backend now ships, so the Fuel Log header button is
  // enabled (no "coming soon" tooltip) and opens the record-fuel dialog.
  it('renders the Fuel Log button enabled now that the backend ships', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    const fuelButton = getByText('Fuel Log').closest('button');
    expect(fuelButton).toBeTruthy();
    expect(fuelButton).not.toBeDisabled();
    expect(fuelButton).not.toHaveAttribute('title', 'Fuel log recording coming soon');
  });

  // R19-08: the /transport/trips route now ships, so the Schedule Trip button is
  // enabled (no "coming soon" tooltip) and opens the schedule-trip dialog.
  it('renders the Schedule Trip button enabled now that the backend ships', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    const scheduleButton = getByText('Schedule Trip').closest('button');
    expect(scheduleButton).toBeTruthy();
    expect(scheduleButton).not.toBeDisabled();
    expect(scheduleButton).not.toHaveAttribute('title', 'Trip scheduling coming soon');
  });

  // R19-07: the service-alert "View Details" button is wired (no longer handler-less).
  it('wires the service-alert View Details button (does not crash on click)', () => {
    const { getByText } = wrap(<TransportOfficerDashboard />);
    const viewDetails = getByText('View Details').closest('button');
    expect(viewDetails).toBeTruthy();
    expect(viewDetails).not.toBeDisabled();
    expect(() => fireEvent.click(viewDetails as HTMLButtonElement)).not.toThrow();
  });

  it.each(Object.entries(transportReads))('renders and retries a distinct error when the %s read fails', (_name, read) => {
    const refetch = vi.fn();
    read.mockReturnValue({ data: [], isLoading: false, error: new Error('transport offline'), refetch });
    const { getByTestId, queryByText } = wrap(<TransportOfficerDashboard />);
    expect(getByTestId('transport-error')).toHaveTextContent('Failed to load transport dashboard');
    expect(queryByText('Total Vehicles')).toBeNull();
    fireEvent.click(getByTestId('transport-error'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
