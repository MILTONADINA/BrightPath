import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

let pendingError: Error | null = null;
let currentError: Error | null = null;
let currentData: Record<string, unknown> | null = null;
let pendingData: Array<Record<string, unknown>> = [];
const cancelMutate = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePrincipalTransfer', () => ({
  useCurrentTransferRequest: () => ({ data: currentData, isLoading: false, error: currentError, refetch: vi.fn() }),
  usePendingTransferRequests: () => ({ data: pendingData, isLoading: false, error: pendingError, refetch: vi.fn() }),
  useCancelTransferRequest: () => ({ mutate: cancelMutate, isPending: false })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import PrincipalTransferPage from '@/pages/platform/PrincipalTransferPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrincipalTransferPage', () => {
  beforeEach(() => {
    pendingError = null;
    currentError = null;
    currentData = null;
    pendingData = [];
    cancelMutate.mockClear();
  });
  it('shows None, zero pending and Ready with no request or pending sections when nothing is in flight', () => {
    wrap(<PrincipalTransferPage />);
    expect(screen.getByText('None')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.queryByText('Your Request')).not.toBeInTheDocument();
    expect(screen.queryByText('Pending Requests')).not.toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('shows the pending current request and pending rows, and cancels that request by id', () => {
    currentData = { id: 'req-7', status: 'pending', reason: 'Relocating', to_principal: { email: 'new@school.test' }, created_at: '2026-11-02T08:00:00Z' };
    pendingData = [{ id: 'req-8', status: 'pending', tenant_name: 'Hillside', from_principal: { full_name: 'Grace Achieng' }, to_principal: { email: 'next@hill.test' }, created_at: '2026-11-03T08:00:00Z' }];
    wrap(<PrincipalTransferPage />);
    expect(screen.getByText('Your Request')).toBeInTheDocument();
    expect(screen.getByText('new@school.test')).toBeInTheDocument();
    expect(screen.getByText('Relocating')).toBeInTheDocument();
    expect(screen.getByText('1 awaiting decision')).toBeInTheDocument();
    expect(screen.getByText('Hillside')).toBeInTheDocument();
    expect(screen.getByText('Grace Achieng')).toBeInTheDocument();
    expect(screen.queryByText('None')).not.toBeInTheDocument();
    expect(cancelMutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Cancel Request'));
    expect(cancelMutate).toHaveBeenCalledTimes(1);
    expect(cancelMutate).toHaveBeenCalledWith('req-7');
  });

  it('surfaces a pending-transfer outage instead of a zero count', () => {
    pendingError = new Error('transfers offline');
    wrap(<PrincipalTransferPage />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('transfers offline');
    expect(screen.queryByText('Ready')).not.toBeInTheDocument();
  });

  it('surfaces a current-transfer outage instead of None/Ready', () => {
    currentError = new Error('current transfer offline');
    wrap(<PrincipalTransferPage />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('current transfer offline');
    expect(screen.queryByText('Ready')).not.toBeInTheDocument();
  });
});
