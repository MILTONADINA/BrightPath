import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

// Mutable so individual tests can flip mobile vs. desktop without re-mocking.
const mobileState = { value: true };
vi.mock('@/hooks/useMobile', () => ({
  useIsMobile: () => mobileState.value,
}));

// Mutable so the regression test can inject a real backend staff row while the
// default keeps the original loading state for the smoke test.
const staffState: { value: any } = {
  value: {
    data: null,
    isLoading: true,
    error: null,
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    refetch: vi.fn(),
  },
};
vi.mock('@/hooks/queries/useStaff', () => ({
  useAllStaff: () => staffState.value,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => (
    <div data-testid="skeleton" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/staff/ManageRolesDialog', () => ({
  ManageRolesDialog: (props: any) => (
    <div
      data-testid="ManageRolesDialog"
      data-user-id={props.userId}
      data-organization-id={props.organizationId}
    >
      {props.children || 'ManageRolesDialog'}
    </div>
  ),
}));

vi.mock('@/components/staff/StaffCard', () => ({
  StaffCard: (props: any) => (
    <div data-testid="StaffCard">{props.children || 'StaffCard'}</div>
  ),
}));

import { StaffTable } from '@/components/staff/StaffTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('StaffTable', () => {
  afterEach(() => {
    cleanup();
    // Restore defaults for the next test.
    mobileState.value = true;
    staffState.value = {
      data: null,
      isLoading: true,
      error: null,
      mutate: vi.fn(),
      mutateAsync: vi.fn(),
      isPending: false,
      refetch: vi.fn(),
    };
  });

  it('shows five loading skeletons and no staff rows while staff load', () => {
    wrap(<StaffTable searchQuery="" roleFilter="all" />);
    expect(screen.getAllByTestId('skeleton')).toHaveLength(5);
    expect(screen.queryByText('Failed to load staff')).not.toBeInTheDocument();
    expect(screen.queryByTestId('StaffCard')).not.toBeInTheDocument();
  });

  it('shows the "Failed to load staff" message with the error text when the staff read fails', () => {
    staffState.value = { data: null, isLoading: false, error: new Error('staff read denied'), refetch: vi.fn() };
    wrap(<StaffTable searchQuery="" roleFilter="all" />);
    expect(screen.getByText('Failed to load staff')).toBeInTheDocument();
    expect(screen.getByText('staff read denied')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  it('resolves the staff name from staff.profiles and shows no personal phone', () => {
    // Regression: the table read staff.users.profiles.full_name (wrong nesting)
    // which is always undefined → "Unknown". The backend row nests `profiles` as
    // a SIBLING of `users` (Prisma include { users, profiles }), so the resolved
    // name must render. feature-17 FR-017: that projection never selects the
    // personal phone, so a row that carried one must still not display it.
    mobileState.value = false; // desktop table path renders the mapped fields directly
    staffState.value = {
      data: [
        {
          id: 's1',
          staff_number: 'EMP-001',
          designation: 'teacher',
          employment_status: 'active',
          created_at: '2025-01-01T00:00:00Z',
          users: { email: 'grace@school.test' },
          profiles: { full_name: 'Grace Mwangi', phone: '+254700111222' },
        },
      ],
      isLoading: false,
      error: null,
      mutate: vi.fn(),
      mutateAsync: vi.fn(),
      isPending: false,
      refetch: vi.fn(),
    };

    wrap(<StaffTable searchQuery="" roleFilter="all" />);

    expect(screen.getByText('Grace Mwangi')).toBeInTheDocument();
    // feature-17 FR-017: the directory projection carries no personal phone, so
    // neither a phone value nor a Phone column may be offered here.
    expect(screen.queryByText('+254700111222')).toBeNull();
    expect(screen.queryByText('Phone')).toBeNull();
    // The broken-nesting fallback must NOT appear for a row that has a profile.
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
    expect(screen.queryByText('Password')).not.toBeInTheDocument();
  });

  it('uses staff.user_id and its organization for role administration', () => {
    mobileState.value = false;
    staffState.value = {
      data: [
        {
          id: 'staff-row-uuid',
          user_id: 'auth-user-uuid',
          organization_id: 'school-a-uuid',
          staff_number: 'EMP-002',
          designation: 'teacher',
          employment_status: 'active',
          created_at: '2025-01-01T00:00:00Z',
          users: { email: 'amina@school.test' },
          profiles: { full_name: 'Amina Diallo', phone: '+221700000000' },
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };

    wrap(<StaffTable searchQuery="" roleFilter="all" />);
    fireEvent.click(screen.getByLabelText('Manage roles for Amina Diallo'));

    const dialog = screen.getByTestId('ManageRolesDialog');
    expect(dialog).toHaveAttribute('data-user-id', 'auth-user-uuid');
    expect(dialog).not.toHaveAttribute('data-user-id', 'staff-row-uuid');
    expect(dialog).toHaveAttribute('data-organization-id', 'school-a-uuid');
  });
});
