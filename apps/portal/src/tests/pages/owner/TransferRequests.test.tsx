import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fetchOwnerTransferRequests = vi.fn();
const fetchOwnerOrganization = vi.fn();
const fetchOrganizationSchools = vi.fn();
vi.mock('@/lib/api/owner', () => ({
  fetchOwnerTransferRequests: () => fetchOwnerTransferRequests(),
  fetchOwnerOrganization: () => fetchOwnerOrganization(),
  fetchOrganizationSchools: (id: string) => fetchOrganizationSchools(id),
}));

vi.mock('@/components/owner/RequestPrincipalTransfer', () => ({
  RequestPrincipalTransfer: ({ schoolId }: { schoolId: string }) => (
    <div data-testid="request-dialog">{schoolId}</div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

import TransferRequests from '@/pages/owner/TransferRequests';

const newQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={newQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TransferRequests (owner)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchOwnerOrganization.mockResolvedValue({ id: 'org-1', name: 'Org' });
    fetchOrganizationSchools.mockResolvedValue([{ id: 'school-1', name: 'Main School' }]);
  });

  it('renders the empty state when there are no requests', async () => {
    fetchOwnerTransferRequests.mockResolvedValue([]);
    wrap(<TransferRequests />);
    await waitFor(() => {
      expect(fetchOwnerTransferRequests).toHaveBeenCalled();
    });
    expect(await screen.findByText(/No transfer requests yet/i)).toBeTruthy();
  });

  it('lists real transfer requests with resolved principal names', async () => {
    fetchOwnerTransferRequests.mockResolvedValue([
      {
        id: 'r-1',
        status: 'pending',
        reason: 'Reassignment',
        effective_date: '2026-07-01',
        created_at: '2026-06-01T00:00:00.000Z',
        from_principal: { id: 'a', full_name: 'Old Principal', email: 'old@x.io' },
        to_principal: { id: 'b', full_name: 'New Principal', email: 'new@x.io' },
      },
    ]);
    wrap(<TransferRequests />);
    expect(await screen.findByText(/Old Principal/)).toBeTruthy();
    expect(screen.getByText(/New Principal/)).toBeTruthy();
    expect(screen.getByText(/Reassignment/)).toBeTruthy();
  });

  it.each([
    ['requests', fetchOwnerTransferRequests],
    ['organization', fetchOwnerOrganization],
    ['schools', fetchOrganizationSchools],
  ])('surfaces a %s outage instead of an empty creation/list workflow', async (_name, failingRead) => {
    fetchOwnerTransferRequests.mockResolvedValue([]);
    failingRead.mockRejectedValueOnce(new Error('owner read offline'));
    wrap(<TransferRequests />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('owner read offline');
    expect(screen.queryByText('Choose a school')).not.toBeInTheDocument();
  });
});
