import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('lucide-react', () => ({
  Bus: () => <span data-testid="icon-bus" />,
  MapPin: () => <span data-testid="icon-mappin" />,
  Users: () => <span data-testid="icon-users" />,
  DollarSign: () => <span data-testid="icon-dollarsign" />,
  Eye: () => <span data-testid="icon-eye" />,
  Pencil: () => <span data-testid="icon-pencil" />,
  Trash2: () => <span data-testid="icon-trash2" />,
  Plus: () => <span />,
  Search: () => <span />,
  X: () => <span />,
}));

// The source file uses these as globals without importing them
const IconStub = () => null;
(globalThis as any).Bus = IconStub;
(globalThis as any).MapPin = IconStub;
(globalThis as any).Users = IconStub;
(globalThis as any).DollarSign = IconStub;
(globalThis as any).Eye = IconStub;
(globalThis as any).Pencil = IconStub;
(globalThis as any).Trash2 = IconStub;

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <span {...props}>{children}</span> }));
vi.mock('@/components/ui/switch', () => ({ Switch: (props: any) => <input type="checkbox" {...props} /> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

import { TransportRoutesList } from '@/pages/admin/TransportRoutesList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockRoutes = [
  {
    id: 'r1',
    route_name: 'Route A - North',
    vehicle_number: 'KAA 123B',
    driver_name: 'John Doe',
    driver_phone: '+254700000000',
    capacity: 40,
    current_passengers: 20,
    monthly_fee: '5000.00',
    is_active: true,
  },
] as any[];

const mockStats = { totalRoutes: 1, totalStops: 5, totalStudents: 20, monthlyRevenue: '100000.00', currency: 'KES' };

const defaultProps = {
  routes: mockRoutes,
  isLoading: false,
  stats: mockStats,
  onViewStops: vi.fn(),
  onAssignStudents: vi.fn(),
  onEditRoute: vi.fn(),
  onDeleteRoute: vi.fn(),
  onToggleActive: vi.fn(),
};

describe('TransportRoutesList', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TransportRoutesList {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows stats cards', () => {
    const { getByText } = wrap(<TransportRoutesList {...defaultProps} />);
    expect(getByText('Total Routes')).toBeTruthy();
    expect(getByText('Total Stops')).toBeTruthy();
  });

  it('shows route name in table', () => {
    const { getByText } = wrap(<TransportRoutesList {...defaultProps} />);
    expect(getByText('Route A - North')).toBeTruthy();
  });

  it('shows Loading routes... when isLoading', () => {
    const { getByText } = wrap(<TransportRoutesList {...defaultProps} isLoading={true} />);
    expect(getByText('Loading routes...')).toBeTruthy();
  });

  it('shows no routes message when routes is empty', () => {
    const { getByText } = wrap(<TransportRoutesList {...defaultProps} routes={[]} />);
    expect(getByText('No routes found. Create your first route to get started.')).toBeTruthy();
  });

  it('shows Routes table header', () => {
    const { getByText } = wrap(<TransportRoutesList {...defaultProps} />);
    expect(getByText('Routes')).toBeTruthy();
  });

  // #19: the tile used to read `KES {((stats?.monthlyRevenue || 0) / 1000)}K`
  // against a key /transport/stats never sent, so it printed a constant "KES 0K"
  // beside a populated routes table, in a hardcoded currency.
  it('renders the measured monthly revenue, not a rounded-to-zero constant', () => {
    const { container } = wrap(<TransportRoutesList {...defaultProps} />);
    const text = container.textContent ?? '';
    expect(text).toContain('100,000');
    expect(text).not.toContain('KES 0K');
    expect(text).not.toMatch(/\b0K\b/);
  });

  it('labels revenue in the tenant currency rather than a hardcoded KES', () => {
    const { container } = wrap(
      <TransportRoutesList
        {...defaultProps}
        stats={{ ...mockStats, monthlyRevenue: '250000.00', currency: 'NGN' }}
        routes={[{ ...mockRoutes[0], monthly_fee: '7500.00' }] as any[]}
      />,
    );
    const text = container.textContent ?? '';
    // Intl renders NGN as "NGN" or "₦" depending on the runtime locale data;
    // either is correct — what must NOT appear is the Kenyan shilling.
    expect(text).toMatch(/NGN|₦/);
    expect(text).not.toContain('KES');
    expect(text).not.toContain('KSh');
  });

  it('renders an em dash, never a zero, when revenue was not measured', () => {
    const { container } = wrap(
      <TransportRoutesList
        {...defaultProps}
        stats={{ totalRoutes: 1, totalStops: 5, totalStudents: 20 }}
      />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('—');
    expect(text).not.toContain('KES 0K');
  });

  it('never invents KES when measured transport money has no currency', () => {
    const { container } = wrap(
      <TransportRoutesList
        {...defaultProps}
        stats={{ ...mockStats, monthlyRevenue: '100.00', currency: null }}
        routes={[{ ...mockRoutes[0], monthly_fee: '25.00' }] as any[]}
      />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('Currency unavailable');
    expect(text).not.toContain('KSh');
    expect(text).not.toContain('KES');
  });
});
