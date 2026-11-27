import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

let mockTenantsError: Error | null = null;
const mockTenantsRefetch = vi.fn();

vi.mock('@/hooks/useTenants', () => ({
  useTenants: () => ({
    tenants: [{ id: 't1', name: 'School A', country_code: 'KE', currency: 'KES', tier: 'free', active: true, created_at: '2024-01-01T00:00:00Z', subdomain: 'school-a', organization_id: 'org1', institution_level: 'secondary', region: 'af-south-1', custom_domain: null }],
    isLoading: false,
    error: mockTenantsError,
    refetch: mockTenantsRefetch,
    createTenant: { mutateAsync: vi.fn(), isPending: false },
    updateTenant: { mutateAsync: vi.fn(), isPending: false },
    deleteTenant: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div>{children}</div> : null,
  AlertDialogAction: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogCancel: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/pages/TenantFormDialog', () => ({
  CreateTenantDialog: ({ trigger }: any) => <div data-testid="create-tenant-dialog">{trigger}</div>,
  EditTenantDialog: () => <div data-testid="edit-tenant-dialog" />,
}));

import TenantManagement from '@/pages/TenantManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TenantManagement', () => {
  beforeEach(() => {
    mockTenantsError = null;
    mockTenantsRefetch.mockReset();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<TenantManagement />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    wrap(<TenantManagement />);
    expect(screen.getByText('Tenant Management')).toBeTruthy();
  });

  it('renders tenant name from data', () => {
    wrap(<TenantManagement />);
    expect(screen.getByText('School A')).toBeTruthy();
  });

  it('renders inside dashboard layout', () => {
    wrap(<TenantManagement />);
    expect(screen.getByTestId('dashboard-layout')).toBeTruthy();
  });

  it('renders a retryable error instead of an empty tenant table when the read fails', () => {
    mockTenantsError = new Error('tenant directory unavailable');

    wrap(<TenantManagement />);

    expect(screen.getByText('Failed to load tenants')).toBeTruthy();
    expect(screen.queryByText('All Tenants')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockTenantsRefetch).toHaveBeenCalledTimes(1);
  });
});
