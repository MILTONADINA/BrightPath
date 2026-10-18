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

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/rbac/permissions', () => ({

}));

vi.mock('@/lib/rbac/roles', () => ({

}));

import { PermissionGate, RoleGate, ConditionalRender } from '@/components/auth/PermissionGate';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PermissionGate', () => {
  it('renders PermissionGate without crashing', () => {
    const { container } = wrap(<PermissionGate permission={undefined as any} permissions={undefined as any} requireAll={undefined as any} fallback={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders RoleGate without crashing', () => {
    const { container } = wrap(<RoleGate role="test" roles={undefined as any} requireAll={undefined as any} fallback={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders ConditionalRender without crashing', () => {
    const { container } = wrap(<ConditionalRender condition={undefined as any} fallback={undefined as any} />);
    expect(container).toBeTruthy();
  });
});
