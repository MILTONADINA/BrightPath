import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { tenantHookState } = vi.hoisted(() => ({
  tenantHookState: {
    tenants: [] as Array<Record<string, unknown>>,
    isLoading: false,
    error: null as Error | null,
    deleteTenant: { mutate: vi.fn() },
  },
}));
const backendPatch = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { patch: (...args: unknown[]) => backendPatch(...args) } }));

const nav = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => nav.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTenants', () => ({
  useTenants: () => tenantHookState,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

import TenantsManager from '@/pages/platform/TenantsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TenantsManager', () => {
  beforeEach(() => {
    tenantHookState.tenants = [];
    tenantHookState.error = null;
    tenantHookState.deleteTenant.mutate.mockClear();
    backendPatch.mockClear();
    nav.navigate.mockClear();
  });

  it('shows the Tenants header and a "No tenants" empty state when the list is empty', () => {
    wrap(<TenantsManager />);
    expect(screen.getByTestId('pageheader').getAttribute('title')).toBe('Tenants');
    expect(screen.getByText('No tenants')).toBeTruthy();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('shows the load-failure state instead of the tenant list when useTenants errors', () => {
    tenantHookState.error = new Error('tenants offline');
    wrap(<TenantsManager />);
    expect(screen.getByTestId('errorstate').getAttribute('title')).toBe('Failed to load');
    expect(screen.queryByText('No tenants')).toBeNull();
  });

  it('requires an exact typed name and suspends rather than hard-deleting', async () => {
    tenantHookState.tenants = [{
      id: 'tenant-tagged', name: 'Lakeview Academy', active: true, tier: 'gold',
      created_at: '2026-01-01T00:00:00.000Z',
    }];
    wrap(<TenantsManager />);
    fireEvent.click(screen.getByRole('button', { name: 'Decommission Lakeview Academy' }));

    const confirmation = screen.getByLabelText('Tenant name');
    const proceed = screen.getByRole('button', { name: 'Continue to restriction' });
    expect(proceed).toBeDisabled();
    fireEvent.change(confirmation, { target: { value: 'Lakeview' } });
    expect(proceed).toBeDisabled();
    fireEvent.change(confirmation, { target: { value: 'Lakeview Academy' } });
    expect(proceed).not.toBeDisabled();
    fireEvent.click(proceed);

    // FR-022 (e77a960032): decommission is a catalogued restriction with its
    // own reason/effective-time/audit fact on the restriction screen, so this
    // screen only routes there — it never PATCHes status and never deletes.
    await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-tagged/restriction'));
    expect(backendPatch).not.toHaveBeenCalled();
    expect(tenantHookState.deleteTenant.mutate).not.toHaveBeenCalled();
  });

  it('renders tenants beyond the former 15-row display cap', () => {
    tenantHookState.tenants = Array.from({ length: 16 }, (_, index) => ({
      id: `tenant-${index + 1}`,
      name: `Tenant ${index + 1}`,
      active: true,
      tier: 'gold',
      created_at: '2026-01-01T00:00:00.000Z',
    }));

    const { getByText } = wrap(<TenantsManager />);

    expect(tenantHookState.tenants.length).toBeGreaterThan(15);
    expect(getByText('Tenant 16')).toBeTruthy();
  });
});
