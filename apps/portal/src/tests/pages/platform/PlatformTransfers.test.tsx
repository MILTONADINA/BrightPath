import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const auth = vi.hoisted(() => ({ role: 'platform_admin' }));
const decision = vi.hoisted(() => ({ mutate: vi.fn() }));
const pending = vi.hoisted(() => ({
  data: [
    {
      id: 'transfer-1',
      tenant_name: 'Tagged School',
      status: 'PENDING',
      created_at: '2026-08-24T00:00:00.000Z',
      from_principal: { full_name: 'Former Principal' },
      to_principal: { full_name: 'Incoming Principal' },
    },
  ],
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: auth.role }],
    hasRole: (role: string) => auth.role === role,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePrincipalTransfer', () => ({
  usePendingTransferRequests: () => ({ data: pending.data, isLoading: false, error: null }),
  useDecideTransferRequest: () => ({ mutate: decision.mutate, isPending: false }),
}));

vi.mock('@/lib/api/platform', () => ({
  TransferRequest: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import PlatformTransfers from '@/pages/platform/PlatformTransfers';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PlatformTransfers', () => {
  beforeEach(() => {
    auth.role = 'platform_admin';
    decision.mutate.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PlatformTransfers />);
    expect(container).toBeTruthy();
  });

  it('shows vendor transfer requests without review controls', () => {
    auth.role = 'vendor';
    wrap(<PlatformTransfers />);

    expect(
      screen.getByText(/Tagged School: Transfer to Incoming Principal/),
    ).toBeInTheDocument();
    expect(screen.queryByText('Approve')).not.toBeInTheDocument();
    expect(screen.queryByText('Deny')).not.toBeInTheDocument();
    expect(screen.getByTestId('pageheader')).toHaveAttribute(
      'description',
      'View principal transfer requests',
    );
  });

  it('preserves platform-admin review controls', () => {
    wrap(<PlatformTransfers />);
    expect(screen.getByText('Approve')).toBeInTheDocument();
    expect(screen.getByText('Deny')).toBeInTheDocument();
  });
});
