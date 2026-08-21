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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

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

vi.mock('@/components/hod/AddDelegationDialog', () => ({
  AddDelegationDialog: ({ children, ...props }: any) => <div data-testid="adddelegationdialog" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

// Backend GET /delegations/active returns RAW department_delegations rows: no
// `profiles` include, permission stored in `permission_scope` Json, notes in
// `reason`. The page must render these without dereferencing a missing relation.
vi.mock('@/lib/api/hod', () => ({
  fetchHodDepartmentId: vi.fn().mockResolvedValue('dept-1'),
  revokeDelegation: vi.fn().mockResolvedValue(undefined),
  fetchDelegationsWithProfiles: vi.fn().mockResolvedValue([
    {
      id: 'del-1',
      delegate_id: 'staff-1',
      permission_scope: { permission: 'verify_grades' },
      start_date: '2026-01-01T00:00:00.000Z',
      end_date: '2026-12-31T00:00:00.000Z',
      reason: 'While I am on leave',
      // NOTE: no `profiles` key — mirrors the real backend payload.
    },
  ]),
}));

import DepartmentDelegations from '@/pages/hod/DepartmentDelegations';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('DepartmentDelegations', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DepartmentDelegations />);
    expect(container).toBeTruthy();
  });

  it('renders a raw active-delegation row (no profiles include) without crashing', async () => {
    const { findByText } = wrap(<DepartmentDelegations />);
    // Permission label derived from permission_scope, not the absent .permission.
    expect(await findByText('Verify Grades')).toBeTruthy();
    // Notes come from `reason`; missing profile name falls back gracefully.
    expect(await findByText('While I am on leave')).toBeTruthy();
    expect(await findByText('Staff member')).toBeTruthy();
  });
});
