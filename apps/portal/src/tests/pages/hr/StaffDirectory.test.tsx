import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// REAL backend GET /staff row shape: name/email/phone live on the NESTED
// `profiles` relation (sibling of users); the staff row itself only carries
// scalar HR columns (staff_number/employee_type/department/employment_status).
// There are NO flat first_name/last_name/email/role/status fields — feeding a
// flat fixture is exactly why the `member.first_name[0]` crash shipped green.
const realStaffRow = {
  id: 'staff-1',
  staff_number: 'EMP-001',
  employee_type: 'teaching',
  designation: 'senior_teacher',
  department: 'academics',
  employment_status: 'active',
  profiles: { full_name: 'Amina Okafor', email: 'amina@school.test', phone: '+254700000000' },
};
// Row with a missing profiles relation must NOT crash (defensive fallback).
const orphanStaffRow = {
  id: 'staff-2',
  staff_number: 'EMP-002',
  employee_type: 'support',
  department: null,
  employment_status: 'probation',
  profiles: null,
};

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const staffHolder: { data: unknown[] } = { data: [] };
vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({ data: staffHolder.data, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStaffStats: () => ({ data: { total: 0, activeCount: 0, teacherCount: 0, adminCount: 0 }, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <div data-testid="avatarfallback" {...props}>{children}</div>
}));

import StaffDirectory from '@/pages/hr/StaffDirectory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StaffDirectory', () => {
  it('shows "No staff members" and a zero member count for an empty directory', () => {
    staffHolder.data = [];
    wrap(<StaffDirectory />);
    expect(screen.getByText('No staff members')).toBeInTheDocument();
    expect(screen.getByText('0 members')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okafor')).not.toBeInTheDocument();
  });

  // Regression: the page used to read flat member.first_name[0]/last_name/email/
  // role/status, but GET /staff returns name on nested profiles.full_name and
  // status on employment_status. With the real nested row it MUST render the
  // resolved name + derived initials + email + type + status, never crash.
  it('renders the nested profiles name, initials, email, type and status from the real row', () => {
    staffHolder.data = [realStaffRow];
    wrap(<StaffDirectory />);
    expect(screen.getByText('Amina Okafor')).toBeTruthy();
    expect(screen.getByText('AO')).toBeTruthy(); // initials derived from full_name
    expect(screen.getByText('amina@school.test')).toBeTruthy();
    expect(screen.getByText('teaching')).toBeTruthy();
    expect(screen.getByText('active')).toBeTruthy();
  });

  it('does not crash and falls back gracefully when the profiles relation is missing', () => {
    staffHolder.data = [orphanStaffRow];
    expect(() => wrap(<StaffDirectory />)).not.toThrow();
    // Name falls back to staff_number; missing department renders the em-dash.
    expect(screen.getByText('EMP-002')).toBeTruthy();
  });
});
