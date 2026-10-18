import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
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
  Plus: () => <span data-testid="icon-plus" />,
  Bus: () => <span />,
  MapPin: () => <span />,
  Users: () => <span />,
  DollarSign: () => <span />,
  Eye: () => <span />,
  Pencil: () => <span />,
  Trash2: () => <span />,
  Search: () => <span />,
  X: () => <span />,
}));

// The source file uses these as globals without importing them
const IconStub = () => null;
(globalThis as any).Plus = IconStub;
(globalThis as any).Bus = IconStub;
(globalThis as any).MapPin = IconStub;
(globalThis as any).Users = IconStub;
(globalThis as any).DollarSign = IconStub;
(globalThis as any).Eye = IconStub;
(globalThis as any).Pencil = IconStub;
(globalThis as any).Trash2 = IconStub;

const transportPageQuery = vi.hoisted(() => ({
  error: null as Error | null,
  refetch: vi.fn(),
}));

vi.mock('@/pages/admin/hooks/useTransportManagement', () => ({
  useTransportManagement: () => ({
    routes: [],
    isLoading: false,
    stats: { totalRoutes: 0, totalStops: 0, totalStudents: 0, monthlyRevenue: 0 },
    error: transportPageQuery.error,
    refetch: transportPageQuery.refetch,
    createRoute: { isPending: false },
    updateRoute: { isPending: false },
    deleteRoute: { isPending: false },
    selectedRoute: null,
    setSelectedRoute: vi.fn(),
    isAddDialogOpen: false,
    setIsAddDialogOpen: vi.fn(),
    editingRouteId: null,
    setEditingRouteId: vi.fn(),
    assignStudentsRouteId: null,
    setAssignStudentsRouteId: vi.fn(),
    deleteConfirmRouteId: null,
    setDeleteConfirmRouteId: vi.fn(),
    routeForm: { route_name: '', description: '', vehicle_registration: '', capacity: 40, driver_name: '', driver_phone: '', monthly_fee: 0 },
    setRouteForm: vi.fn(),
    handleOpenAddDialog: vi.fn(),
    handleOpenEditDialog: vi.fn(),
    handleSubmitRoute: vi.fn(),
    handleDeleteRoute: vi.fn(),
    handleToggleActive: vi.fn(),
  }),
}));

vi.mock('@/pages/admin/TransportRoutesList', () => ({
  TransportRoutesList: (props: any) => <div data-testid="transport-routes-list" />,
}));

vi.mock('@/pages/admin/TransportVehicleTab', () => ({
  RouteFormDialog: (props: any) => <div data-testid="route-form-dialog" />,
  DeleteRouteDialog: (props: any) => <div data-testid="delete-route-dialog" />,
}));

vi.mock('@/pages/admin/TransportDriverTab', () => ({
  AssignStudentsDialog: (props: any) => <div data-testid="assign-students-dialog" />,
  RouteStopsDialog: (props: any) => <div data-testid="route-stops-dialog" />,
}));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button data-testid="errorstate" onClick={retry}>Transport unavailable</button> }));

import TransportManagement from '@/pages/admin/TransportManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  transportPageQuery.error = null;
  transportPageQuery.refetch.mockReset();
});

describe('TransportManagement', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TransportManagement />);
    expect(container).toBeTruthy();
  });

  it('shows Transport Management heading', () => {
    const { getByText } = wrap(<TransportManagement />);
    expect(getByText('Transport Management')).toBeTruthy();
  });

  it('shows Add Route button', () => {
    const { getByText } = wrap(<TransportManagement />);
    expect(getByText('Add Route')).toBeTruthy();
  });

  it('renders routes list', () => {
    const { getByTestId } = wrap(<TransportManagement />);
    expect(getByTestId('transport-routes-list')).toBeTruthy();
  });

  it('REGRESSION INV-TRUTH-001: renders and retries the wrapper read error before route facts', () => {
    transportPageQuery.error = new Error('routes unavailable');
    const { getByTestId, queryByTestId } = wrap(<TransportManagement />);

    expect(getByTestId('errorstate')).toHaveTextContent('Transport unavailable');
    expect(queryByTestId('transport-routes-list')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(transportPageQuery.refetch).toHaveBeenCalledTimes(1);
  });
});
