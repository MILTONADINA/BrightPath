import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ownerApi = vi.hoisted(() => ({
  context: vi.fn(), schools: vi.fn(), users: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: { error: Error; retry: () => void }) => (
    <button data-testid="owner-read-error" onClick={retry}>{error.message}</button>
  ),
}));

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerContext: ownerApi.context,
  fetchSchoolsWithPrincipals: ownerApi.schools,
  fetchAvailablePrincipals: ownerApi.users,
  assignPrincipal: vi.fn(),
  invitePrincipal: vi.fn(),
}));

vi.mock('@/pages/owner/AssignPrincipalDialog', () => ({
  AssignPrincipalDialog: (props: any) => <div data-testid="AssignPrincipalDialog">{props.children || 'AssignPrincipalDialog'}</div>
}));

import AssignPrincipals from '@/pages/owner/AssignPrincipals';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssignPrincipals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    qc.clear();
    ownerApi.context.mockResolvedValue({ organization_id: 'org-1', organization_name: 'BrightPath Network', tenant_id: 'tenant-1', school_id: null });
    ownerApi.schools.mockResolvedValue([
      { id: 'school-1', organization_id: 'leaf-1', name: 'Sunrise Academy', principal_id: 'principal-1', principal_name: 'Alice Mwangi', principal_email: 'alice@sunrise.test' },
      { id: 'school-2', organization_id: 'leaf-2', name: 'Valley High', principal_id: null, principal_name: null, principal_email: null },
    ]);
    ownerApi.users.mockResolvedValue([]);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<AssignPrincipals />);
    expect(container).toBeTruthy();
  });

  it('renders leadership actions and searches rows through the shared DataTable contract', async () => {
    wrap(<AssignPrincipals />);

    await waitFor(() => {
      expect(screen.getByText('Sunrise Academy')).toBeTruthy();
    });
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.getByText('Change Principal')).toBeTruthy();
    expect(screen.getByText('Assign Principal')).toBeTruthy();

    fireEvent.change(screen.getByRole('textbox', { name: 'Search table' }), {
      target: { value: 'Valley' },
    });

    expect(screen.queryByText('Sunrise Academy')).toBeNull();
    expect(screen.getByText('Valley High')).toBeTruthy();
  });

  it('renders a retryable error instead of an empty school table after a failed read (INV-TRUTH-001)', async () => {
    ownerApi.schools.mockRejectedValueOnce(new Error('directory unavailable'));
    wrap(<AssignPrincipals />);
    expect(await screen.findByTestId('owner-read-error')).toHaveTextContent('directory unavailable');
    fireEvent.click(screen.getByTestId('owner-read-error'));
    await waitFor(() => expect(ownerApi.schools.mock.calls.length).toBeGreaterThan(1));
  });

  it('loads principal candidates only from the selected school leaf (INV-TENANCY-009)', async () => {
    wrap(<AssignPrincipals />);
    await screen.findByText('Valley High');

    expect(ownerApi.users).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Assign Principal'));

    await waitFor(() => expect(ownerApi.users).toHaveBeenCalledWith('leaf-2'));
    expect(ownerApi.users).not.toHaveBeenCalledWith('org-1');
  });
});
