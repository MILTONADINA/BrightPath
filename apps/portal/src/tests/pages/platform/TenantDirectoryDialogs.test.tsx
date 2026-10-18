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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/platform/ImpersonateUserDialog', () => ({
  ImpersonateUserDialog: (props: any) => props.open ? <div data-testid="ImpersonateUserDialog">ImpersonateUserDialog</div> : null,
}));

vi.mock('@/components/platform/TenantSubscriptionManager', () => ({
  TenantSubscriptionManager: (props: any) => <div data-testid="TenantSubscriptionManager">TenantSubscriptionManager</div>,
}));

vi.mock('@/lib/api/platform', () => ({
  fetchTenantDirectoryList: vi.fn().mockResolvedValue([]),
  fetchTenantRegistryList: vi.fn().mockResolvedValue([]),
}));

import {
  TenantDetailsDialog,
  SubscriptionDialog,
  SuspendDialog,
  ImpersonateDialogWrapper,
} from '@/pages/platform/TenantDirectoryDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleTenant = {
  id: 'tenant-1',
  name: 'Sunshine Academy',
  institution_level: 'primary',
  country_code: 'KE',
  currency: 'KES',
  created_at: '2026-01-01T00:00:00Z',
  active: true,
  slug: 'sunshine-academy',
};

describe('TenantDetailsDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <TenantDetailsDialog open={false} onOpenChange={vi.fn()} tenant={sampleTenant} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with a tenant', () => {
    const { getByTestId } = wrap(
      <TenantDetailsDialog open={true} onOpenChange={vi.fn()} tenant={sampleTenant} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders when open with null tenant', () => {
    const { getByTestId } = wrap(
      <TenantDetailsDialog open={true} onOpenChange={vi.fn()} tenant={null} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });
});

describe('SubscriptionDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <SubscriptionDialog open={false} onOpenChange={vi.fn()} tenant={sampleTenant} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with a tenant', () => {
    const { getByTestId } = wrap(
      <SubscriptionDialog open={true} onOpenChange={vi.fn()} tenant={sampleTenant} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });
});

describe('SuspendDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <SuspendDialog
        open={false}
        onOpenChange={vi.fn()}
        tenant={sampleTenant}
        onSuspend={vi.fn()}
        isPending={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open', () => {
    const { getByTestId } = wrap(
      <SuspendDialog
        open={true}
        onOpenChange={vi.fn()}
        tenant={sampleTenant}
        onSuspend={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders with isPending true', () => {
    const { container } = wrap(
      <SuspendDialog
        open={true}
        onOpenChange={vi.fn()}
        tenant={sampleTenant}
        onSuspend={vi.fn()}
        isPending={true}
      />
    );
    expect(container).toBeTruthy();
  });
});

describe('ImpersonateDialogWrapper', () => {
  it('renders nothing when user is null', () => {
    const { container } = wrap(
      <ImpersonateDialogWrapper open={true} onClose={vi.fn()} user={null} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders when open with a user', () => {
    const { getByTestId } = wrap(
      <ImpersonateDialogWrapper
        open={true}
        onClose={vi.fn()}
        user={{ id: 'u-1', name: 'Test Admin', tenantName: 'Sunshine Academy' }}
      />
    );
    expect(getByTestId('ImpersonateUserDialog')).toBeTruthy();
  });
});
