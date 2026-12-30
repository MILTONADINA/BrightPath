import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

type Q = { data: unknown; isLoading: boolean; error: Error | null };
const h = vi.hoisted(() => ({
  vehicles: { data: undefined, isLoading: false, error: null } as Q,
  drivers: { data: undefined, isLoading: false, error: null } as Q,
  routes: { data: undefined, isLoading: false, error: null } as Q,
  stats: { data: undefined, isLoading: false, error: null } as Q,
  driverPages: [] as number[],
}));

vi.mock('@/hooks/useTransport', () => ({
  useTransportVehicles: () => h.vehicles,
  useTransportDrivers: (page: number) => {
    h.driverPages.push(page);
    return h.drivers;
  },
  useTransportRoutes: () => h.routes,
  useTransportStats: () => h.stats,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: { title: string; message: string }) => <div role="alert">{title}: {message}</div>,
}));
vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ title }: { title: string }) => <div data-testid="emptystate">{title}</div>,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: { title: string; description: string }) => <header><h1>{title}</h1><p>{description}</p></header>,
}));
vi.mock('@/pages/transport/custody/VehicleSafetyRecordsDialog', () => ({
  VehicleSafetyRecordsDialog: ({ registration }: { registration: string }) => <div role="dialog">Safety records for {registration}</div>,
}));

import TransportFleet from '@/pages/transport/TransportFleet';

const ok = (data: unknown): Q => ({ data, isLoading: false, error: null });

describe('TransportFleet', () => {
  beforeEach(() => {
    h.vehicles = ok([]);
    h.drivers = ok({ items: [], meta: { total: 0, page: 1, limit: 25 } });
    h.routes = ok([]);
    h.stats = ok(undefined);
    h.driverPages = [];
  });

  it('shows only a progress indicator while vehicles load', () => {
    h.vehicles = { data: undefined, isLoading: true, error: null };
    render(<TransportFleet />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Transport Fleet' })).toBeNull();
  });

  it.each(['vehicles', 'drivers', 'routes', 'stats'] as const)('shows the error state instead of an empty fleet when the %s read fails', (key) => {
    h[key] = { data: undefined, isLoading: false, error: new Error('offline') };
    render(<TransportFleet />);
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load: Please try again or contact support.');
    expect(screen.queryByText('No vehicles')).toBeNull();
  });

  it('shows empty states for vehicles, drivers and routes when the fleet is empty, and requests driver page 1', () => {
    render(<TransportFleet />);
    expect(screen.getByRole('heading', { name: 'Transport Fleet' })).toBeInTheDocument();
    expect(screen.getByTestId('emptystate')).toHaveTextContent('No vehicles');
    fireEvent.click(screen.getByRole('tab', { name: 'Drivers' }));
    expect(screen.getByTestId('emptystate')).toHaveTextContent('No drivers');
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(screen.getByTestId('emptystate')).toHaveTextContent('No routes');
    expect(h.driverPages[0]).toBe(1);
  });

  it('lists vehicles, drivers and routes with active/total counts derived from the lists', () => {
    h.vehicles = ok([
      { id: 'v1', vehicle_registration: 'KCA 123A', make: 'Isuzu', model: 'NQR', capacity: 33, status: 'active' },
      { id: 'v2', vehicle_registration: 'KCB 456B', make: 'Toyota', model: 'Coaster', capacity: 29, status: 'maintenance' },
    ]);
    h.drivers = ok({
      items: [{ id: 'd1', first_name: 'Jane', last_name: 'Wanjiru', phone: '+254700000001', license_number: 'DL-9', status: 'active' }],
      meta: { total: 1, page: 1, limit: 25 },
    });
    h.routes = ok([{ id: 'r1', route_name: 'Thika Road', description: 'Morning pickup', is_active: true, vehicle_registration: 'KCA 123A' }]);
    render(<TransportFleet />);

    // Active/Total stat cards: vehicles 1/2, drivers 1/1, routes 1/1.
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getAllByText('1/1')).toHaveLength(2);
    expect(screen.getByText('2 vehicles')).toBeInTheDocument();

    const vehicleRow = screen.getByText('KCB 456B').closest('tr');
    expect(vehicleRow).not.toBeNull();
    expect(within(vehicleRow as HTMLElement).getByText('Toyota Coaster')).toBeInTheDocument();
    expect(within(vehicleRow as HTMLElement).getByText('maintenance')).toBeInTheDocument();
    expect(screen.queryByTestId('emptystate')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Drivers' }));
    expect(screen.getByText('1 drivers')).toBeInTheDocument();
    expect(screen.getByText('Jane Wanjiru')).toBeInTheDocument();
    expect(screen.getByText('DL-9')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(screen.getByText('Thika Road')).toBeInTheDocument();
    expect(screen.getByText('Morning pickup')).toBeInTheDocument();
    expect(screen.queryByTestId('emptystate')).toBeNull();
  });

  it('opens the safety records dialog for the chosen vehicle', () => {
    h.vehicles = ok([{ id: 'v1', vehicle_registration: 'KCA 123A', capacity: 33, status: 'active' }]);
    render(<TransportFleet />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Records' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Safety records for KCA 123A');
  });
});
