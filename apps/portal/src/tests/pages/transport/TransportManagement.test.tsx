import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  fetchRoutes: vi.fn(),
  createRoute: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/transport', () => ({ fetchTransportRoutes: h.fetchRoutes, createTransportRoute: h.createRoute }));
vi.mock('@/lib/api/profile', () => ({ fetchMyOrganizationId: vi.fn() }));
vi.mock('@/pages/transport/custody/AssignLearnerDialog', () => ({ AssignLearnerDialog: () => null }));

import TransportManagement from '@/pages/transport/TransportManagement';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><TransportManagement /></QueryClientProvider>);
};

describe('TransportManagement', () => {
  beforeEach(() => {
    h.fetchRoutes.mockReset();
  });

  it('fetches routes for the profile tenant and lists each route with driver, vehicle, capacity and fee', async () => {
    h.fetchRoutes.mockResolvedValue([
      { id: 'r1', route_name: 'Westlands Loop', driver_name: 'John Kamau', driver_phone: '+254700000001', vehicle_registration: 'KCA 123A', capacity: 33, monthly_fee: '2500.00' },
    ]);
    wrap();
    expect(screen.getByRole('heading', { level: 1, name: 'Transport Management' })).toBeInTheDocument();
    const cell = await screen.findByText('Westlands Loop');
    const row = cell.closest('tr');
    expect(row).not.toBeNull();
    const cells = within(row as HTMLElement).getAllByRole('cell').map((c) => c.textContent);
    expect(cells).toEqual(['Westlands Loop', 'John Kamau+254700000001', 'KCA 123A', '33', '2500.00']);
    expect(h.fetchRoutes).toHaveBeenCalledWith('t1');
  });

  it('shows "No routes found" when the tenant has no routes', async () => {
    h.fetchRoutes.mockResolvedValue([]);
    wrap();
    expect(await screen.findByText('No routes found')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  it('shows "Loading..." in the table while routes are being fetched', () => {
    h.fetchRoutes.mockReturnValue(new Promise(() => undefined));
    wrap();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });
});
