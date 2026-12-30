import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const routesData: any[] = [];
const statsState: any = {
  data: { monthlyRevenue: '0.00', currency: 'NGN' },
  isLoading: false,
  error: null,
};

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTransport', () => ({
  useTransportRoutes: () => ({ data: routesData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useTransportStats: () => statsState,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import TransportDashboard from '@/pages/transport/TransportDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TransportDashboard', () => {
  it('shows the Transport header and the "No routes" empty state when no routes are returned', () => {
    routesData.length = 0;
    statsState.data = { monthlyRevenue: '0.00', currency: 'NGN' };
    const { getByTestId, queryByTestId } = wrap(<TransportDashboard />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Transport');
    expect(getByTestId('emptystate')).toHaveAttribute('title', 'No routes');
    expect(queryByTestId('table')).toBeNull();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('reads backend field names and does not crash on a null monthly_fee', () => {
    // Real backend shape from findAllRoutes: route_name / vehicle_registration,
    // route_stops[], _count.transport_assignments, and a nullable monthly_fee.
    routesData.length = 0;
    statsState.data = { monthlyRevenue: '0.00', currency: 'NGN' };
    routesData.push({
      id: 'r1',
      route_name: 'North Line',
      vehicle_registration: 'KAA 123X',
      driver_name: 'Jane Doe',
      capacity: 40,
      monthly_fee: null, // route created without a fee
      is_active: true,
      route_stops: [{ id: 's1' }, { id: 's2' }],
      _count: { transport_assignments: 12 },
    });

    const { container } = wrap(<TransportDashboard />);
    const text = container.textContent || '';

    // Name + vehicle come from the real backend keys (previously always blank).
    expect(text).toContain('North Line');
    expect(text).toContain('KAA 123X');
    // Passengers stat/column reads _count.transport_assignments (was always 0).
    expect(text).toContain('12/40');
    // Stops stat reads route_stops length (was always 0).
    expect(text).toContain('2');
    // Null monthly_fee renders a dash instead of throwing TypeError.
    expect(text).toContain('-');
  });

  it('labels an exact route fee with the non-KES stats currency', () => {
    routesData.length = 0;
    routesData.push({
      id: 'r-ngn',
      route_name: 'Lagos Line',
      capacity: 10,
      monthly_fee: '7500.00',
      is_active: true,
    });
    statsState.data = { monthlyRevenue: '7500.00', currency: 'NGN' };

    const { container } = wrap(<TransportDashboard />);
    const text = container.textContent ?? '';
    expect(text).toMatch(/NGN|₦/);
    expect(text).not.toContain('KSh');
    expect(text).not.toContain('KES');
  });

  it('renders currency unavailable instead of inventing KES', () => {
    routesData.length = 0;
    routesData.push({
      id: 'r-unknown-currency',
      route_name: 'Unlabelled Line',
      capacity: 10,
      monthly_fee: '25.00',
      is_active: true,
    });
    statsState.data = { monthlyRevenue: '25.00', currency: null };

    const { container } = wrap(<TransportDashboard />);
    const text = container.textContent ?? '';
    expect(text).toContain('Currency unavailable');
    expect(text).not.toContain('KSh');
    expect(text).not.toContain('KES');
  });
});
