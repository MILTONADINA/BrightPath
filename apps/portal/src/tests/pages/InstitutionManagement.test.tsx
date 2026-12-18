import { describe, it, expect, vi, beforeEach } from 'vitest';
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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const hooks = vi.hoisted(() => ({
  organization: { data: { id: 'org-1' } as { id: string } | null, isLoading: false, error: null as Error | null },
  institutions: { data: [] as any[], isLoading: false, error: null as Error | null },
  tenants: { data: [] as any[], isLoading: false, error: null as Error | null },
  refetchOrganization: vi.fn(), refetchInstitutions: vi.fn(), refetchTenants: vi.fn(),
}));

vi.mock('@/hooks/useSubscriptionManagement', () => ({
  useOrganizationInstitutions: () => ({ ...hooks.institutions, refetch: hooks.refetchInstitutions }),
  useAssignInstitutionToOrg: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useRemoveInstitutionFromOrg: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAvailableTenants: () => ({ ...hooks.tenants, refetch: hooks.refetchTenants }),
  useUserOrganization: () => ({ ...hooks.organization, refetch: hooks.refetchOrganization })
}));

vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button onClick={retry}>Retry institution data</button> }));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({ children, ...props }: any) => <div data-testid="confirmdialog" {...props}>{children}</div>
}));

import InstitutionManagement from '@/pages/InstitutionManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InstitutionManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hooks.organization.error = null; hooks.organization.data = { id: 'org-1' };
    hooks.institutions.error = null; hooks.tenants.error = null;
  });

  it('shows the No Institutions Yet empty state for an organization with no institutions', () => {
    wrap(<InstitutionManagement />);
    expect(screen.getByText('No Institutions Yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry institution data' })).toBeNull();
  });

  it('tells a user outside any organization that they must join one', () => {
    hooks.organization.data = null;
    wrap(<InstitutionManagement />);
    expect(screen.getByText('You must be part of an organization to manage institutions.')).toBeInTheDocument();
  });

  it.each(['organization', 'institutions', 'tenants'] as const)('renders a retryable error before false organization UI when %s fails', (failedRead) => {
    hooks[failedRead].error = new Error(`${failedRead} unavailable`);
    wrap(<InstitutionManagement />);
    expect(screen.getByRole('button', { name: 'Retry institution data' })).toBeTruthy();
    expect(screen.queryByText('No Institutions Yet')).toBeNull();
    expect(screen.queryByText('You must be part of an organization to manage institutions.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry institution data' }));
    expect(hooks.refetchOrganization).toHaveBeenCalledOnce();
    expect(hooks.refetchInstitutions).toHaveBeenCalledOnce();
    expect(hooks.refetchTenants).toHaveBeenCalledOnce();
  });
});
