import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// REAL backend row shapes. GET /staff returns Prisma rows with include
// { users: true, profiles: true } — the display name lives on the SIBLING
// profiles relation (staff.profiles.full_name), email on profiles.email,
// status on employment_status. No flat first_name/last_name/email exist.
const STAFF_ROWS = [
  {
    id: 'st1',
    staff_number: 'EMP-001',
    employment_status: 'active',
    hire_date: '2024-01-15T00:00:00.000Z',
    profiles: { full_name: 'Amina Okeke', email: 'amina@brightpath.school' },
  },
  // Row with no profile (FK not yet linked) → falls back to staff_number.
  {
    id: 'st2',
    staff_number: 'EMP-002',
    employment_status: 'on_leave',
    profiles: null,
  },
];

// GET /departments findAll returns raw rows WITHOUT a `head` relation — only
// head_of_department_id. So d.head is undefined and the Head column shows "-".
const DEPT_ROWS = [
  { id: 'd1', name: 'Mathematics', code: 'MATH', description: 'Math dept', head_of_department_id: 'st1' },
];

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mutable holder so individual tests can swap between the loading state and
// fully-resolved backend rows without re-mocking the module.
const staffState: { staff: unknown; departments: unknown; loading: boolean } = {
  staff: null,
  departments: null,
  loading: true,
};

// Stable spy so the confirmation test can assert delete is NOT fired on the first click.
const mockDeleteMutate = vi.fn();

vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({ data: staffState.staff, isLoading: staffState.loading, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDepartments: () => ({ data: staffState.departments, isLoading: staffState.loading, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStaffStats: () => ({ data: staffState.loading ? null : { total: 2, active: 1, teaching: 13 }, isLoading: staffState.loading, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteStaff: () => ({ data: null, isLoading: false, error: null, mutate: mockDeleteMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

// Capture ConfirmDialog props so the test can drive confirm/cancel deterministically.
vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({ open, onConfirm }: any) =>
    open ? <button data-testid="confirm-delete" onClick={onConfirm}>confirm</button> : null,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import StaffDashboard from '@/pages/staff/StaffDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StaffDashboard', () => {
  it('renders without crashing (loading state)', () => {
    staffState.staff = null;
    staffState.departments = null;
    staffState.loading = true;
    const { container } = wrap(<StaffDashboard />);
    expect(container).toBeTruthy();
  });

  // Regression: the staff row carries the name on the NESTED profiles relation
  // (profiles.full_name), NOT a flat first_name/last_name. The fabricated flat
  // fixtures are why the blank-name bug shipped green — assert the resolved render.
  it('renders the nested profiles.full_name and profiles.email from real /staff rows', () => {
    staffState.staff = STAFF_ROWS;
    staffState.departments = DEPT_ROWS;
    staffState.loading = false;
    wrap(<StaffDashboard />);

    // Name resolves from profiles.full_name, email from profiles.email.
    expect(screen.getByText('Amina Okeke')).toBeTruthy();
    expect(screen.getByText('amina@brightpath.school')).toBeTruthy();

    // Row with no profile falls back to staff_number (never blank).
    expect(screen.getByText('EMP-002')).toBeTruthy();
  });

  // LOCKING TEST: deleting a staff member is destructive and must require an explicit
  // confirmation step — clicking the row delete button must NOT fire the mutation until
  // the confirm dialog is accepted.
  it('does not delete on the first click; requires confirmation', () => {
    mockDeleteMutate.mockClear();
    staffState.staff = STAFF_ROWS;
    staffState.departments = DEPT_ROWS;
    staffState.loading = false;
    wrap(<StaffDashboard />);

    // Click the row delete button — this only opens the confirm dialog.
    const deleteButtons = screen.getAllByTestId('button');
    fireEvent.click(deleteButtons[0]);
    expect(mockDeleteMutate).not.toHaveBeenCalled();

    // Confirming actually performs the delete.
    fireEvent.click(screen.getByTestId('confirm-delete'));
    expect(mockDeleteMutate).toHaveBeenCalledWith('st1');
  });

  it('renders department rows; head shows "-" because findAll omits the head relation', () => {
    staffState.staff = STAFF_ROWS;
    staffState.departments = DEPT_ROWS;
    staffState.loading = false;
    wrap(<StaffDashboard />);

    expect(screen.getByText('Mathematics')).toBeTruthy();
    // d.head is undefined (only head_of_department_id is returned) → guarded "-".
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });
});

it('renders the backend teaching-staff count', () => {
  wrap(<StaffDashboard />);
  expect(screen.getByText('Teachers')).toBeTruthy();
  expect(screen.getByText('13')).toBeTruthy();
});
