import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAPIKeys', () => ({
  useAPIKeys: () => ({
    apiKeys: [{
      id: 'key-1', name: 'Legacy record', key_prefix: 'bp_old',
      permissions: ['read'], rate_limit: 1000, status: 'active',
      is_active: true, created_at: '2026-01-01T00:00:00Z',
    }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    revokeAPIKey: vi.fn(),
    enforcement: {
      authenticates_requests: false, scopes_enforced: false,
      rate_limit_enforced: false, expiry_enforced: false,
      notes: ['No request path accepts API keys'],
    },
  })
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/APIKeyDialogs', () => ({
  CreateAPIKeyDialog: (props: any) => <div data-testid="CreateAPIKeyDialog">{props.children || 'CreateAPIKeyDialog'}</div>,
  RevokeAPIKeyDialog: (props: any) => <div data-testid="RevokeAPIKeyDialog">{props.children || 'RevokeAPIKeyDialog'}</div>
}));

import APIKeysManagement from '@/pages/admin/APIKeysManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('APIKeysManagement', () => {
  it('renders records truthfully and exposes no issuance action', () => {
    const { container } = wrap(<APIKeysManagement />);
    expect(container).toBeTruthy();
    expect(screen.getByText('API-key authentication is not available')).toBeInTheDocument();
    expect(screen.getByText('Not accepted')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'API-key issuance unavailable' })).toBeDisabled();
    expect(screen.queryByText('Create API Key')).not.toBeInTheDocument();
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
  });
});
