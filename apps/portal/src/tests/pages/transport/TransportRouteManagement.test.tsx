import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

interface Route { id: string; route_name?: string; name?: string; description?: string; is_active: boolean; distance_km?: number; estimated_duration?: number }
interface Vehicle { id: string; vehicle_registration: string; capacity: number; status: string }
interface Q<T> { data: T[] | undefined; isLoading: boolean; error: Error | null }

const state = vi.hoisted(() => ({
  routes: { data: [], isLoading: false, error: null } as Q<Route>,
  vehicles: { data: [], isLoading: false, error: null } as Q<Vehicle>,
  mutate: vi.fn(),
}));

vi.mock('@/hooks/useTransport', () => ({
  useTransportRoutes: () => state.routes,
  useTransportVehicles: () => state.vehicles,
  useCreateRoute: () => ({ mutate: state.mutate, isPending: false }),
}));

vi.mock('@/pages/transport/custody/RouteVersionsDialog', () => ({
  RouteVersionsDialog: ({ routeId, routeName }: { routeId: string; routeName: string }) => (
    <div data-testid="route-versions">{`${routeId}:${routeName}`}</div>
  ),
}));

import TransportRouteManagement from '@/pages/transport/TransportRouteManagement';

const renderPage = () => render(<MemoryRouter><TransportRouteManagement /></MemoryRouter>);

describe('TransportRouteManagement', () => {
  beforeEach(() => {
    state.routes = { data: [], isLoading: false, error: null };
    state.vehicles = { data: [], isLoading: false, error: null };
    state.mutate.mockReset();
  });

  it('shows a progress indicator while routes or vehicles load', () => {
    state.vehicles = { data: undefined, isLoading: true, error: null };
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Transport Routes')).toBeNull();
  });

  it('shows the load failure title when a read fails', () => {
    state.routes = { data: undefined, isLoading: false, error: new Error('routes down') };
    renderPage();
    expect(screen.getByText('Failed to load transport data')).toBeInTheDocument();
  });

  it('shows both empty states when there are no routes or vehicles', () => {
    renderPage();
    expect(screen.getByText('No routes configured')).toBeInTheDocument();
    expect(screen.getByText('No vehicles')).toBeInTheDocument();
  });

  it('renders route and vehicle rows with active counts', () => {
    state.routes = {
      data: [
        { id: 'r1', route_name: 'Westlands Loop', description: 'Morning run', is_active: true, distance_km: 12, estimated_duration: 40 },
        { id: 'r2', route_name: 'Karen Line', is_active: false },
      ],
      isLoading: false,
      error: null,
    };
    state.vehicles = {
      data: [{ id: 'v1', vehicle_registration: 'KDA 123A', capacity: 33, status: 'active' }],
      isLoading: false,
      error: null,
    };
    renderPage();
    const westlands = screen.getByRole('row', { name: /Westlands Loop/ });
    expect(within(westlands).getByText('Morning run')).toBeInTheDocument();
    expect(within(westlands).getByText('12 km')).toBeInTheDocument();
    expect(within(westlands).getByText('40 min')).toBeInTheDocument();
    expect(within(westlands).getByText('Active')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Karen Line/ })).getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('2 routes configured')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /KDA 123A/ })).toHaveTextContent('33');
    expect(screen.getByText('Active Routes').parentElement?.nextElementSibling).toHaveTextContent('1');
  });

  it('creates a route with the typed name and description as an active route', () => {
    renderPage();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add Route' })[0]);
    const dialog = screen.getByRole('dialog');
    const add = within(dialog).getByRole('button', { name: 'Add' });
    expect(add).toBeDisabled();
    const [name, description] = within(dialog).getAllByRole('textbox');
    fireEvent.change(name, { target: { value: 'Ruiru Express' } });
    fireEvent.change(description, { target: { value: 'Evening' } });
    fireEvent.click(add);
    expect(state.mutate).toHaveBeenCalledWith(
      { route_name: 'Ruiru Express', description: 'Evening', is_active: true },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('opens the versions dialog for the chosen route', () => {
    state.routes = { data: [{ id: 'r1', route_name: 'Westlands Loop', is_active: true }], isLoading: false, error: null };
    renderPage();
    fireEvent.click(within(screen.getByRole('row', { name: /Westlands Loop/ })).getByRole('button', { name: 'Versions' }));
    expect(screen.getByTestId('route-versions')).toHaveTextContent('r1:Westlands Loop');
  });
});
