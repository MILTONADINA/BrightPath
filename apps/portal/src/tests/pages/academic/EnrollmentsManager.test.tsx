import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const enrollmentHooks = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  useClassEnrollments: vi.fn(),
  useClassEnrollmentPage: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ classId: 'class-1' }), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const who = vi.hoisted(() => ({ admitted: new Set<string>() }));

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: who.admitted }),
}));
vi.mock('@/pages/admin/role-grants/grant-access', () => ({
  projectionAdmits: (projection: { admitted: Set<string> }, operation: string) => projection.admitted.has(operation),
}));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: enrollmentHooks.useClassEnrollments,
  useClassEnrollmentPage: enrollmentHooks.useClassEnrollmentPage,
  useClassEnrollmentStats: () => ({ data: { total: enrollmentHooks.rows.length, active: 20, pending: 0, withdrawn: 1 }, isLoading: false, error: null }),
  useDeleteEnrollment: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

import EnrollmentsManager from '@/pages/academic/EnrollmentsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EnrollmentsManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    who.admitted = new Set(['BP-PROGRESSION-WITHDRAW-001']);
    enrollmentHooks.rows = Array.from({ length: 21 }, (_, index) => ({
      id: `enrollment-${index + 1}`,
      status: index === 20 ? 'withdrawn' : 'enrolled',
      students: {
        admission_number: `ADM-${index + 1}`,
        first_name: index === 20 ? 'Withdrawn' : 'Active',
        last_name: index === 20 ? 'Learner' : `${index + 1}`,
        profiles: { full_name: index === 20 ? 'Withdrawn Learner' : `Active ${index + 1}` },
      },
      class_sections: { name: 'Class One' },
    }));
    enrollmentHooks.useClassEnrollments.mockReturnValue({
      data: enrollmentHooks.rows,
      isLoading: false,
      error: null,
    });
    enrollmentHooks.useClassEnrollmentPage.mockReturnValue({
      data: {
        data: enrollmentHooks.rows,
        meta: { total: 21, page: 1, limit: 25, hasMore: false },
      },
      isLoading: false,
      error: null,
    });
  });

  it('uses the paginated all-status class query', () => {
    wrap(<EnrollmentsManager />);

    expect(enrollmentHooks.useClassEnrollmentPage).toHaveBeenCalledWith('class-1', 1, 25);
  });

  it('renders every enrollment returned on the server page', () => {
    wrap(<EnrollmentsManager />);

    expect(screen.getByText('Withdrawn Learner')).toBeInTheDocument();
  });

  const membershipRow = () => {
    Object.assign(enrollmentHooks.rows[0], { id: 'membership-1', record_kind: 'membership' });
    enrollmentHooks.rows.splice(1);
  };

  it('B1230-AC7 a membership row offers its withdrawal and no delete', () => {
    membershipRow();
    wrap(<EnrollmentsManager />);

    expect(screen.queryByRole('button', { name: 'Delete enrollment' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Withdraw Active 1' })).toHaveAttribute(
      'href',
      '/academic/enrollments/membership-1/withdraw',
    );
  });

  it('B1230-AC7 without the withdrawal capability a membership row offers nothing', () => {
    who.admitted = new Set();
    membershipRow();
    wrap(<EnrollmentsManager />);

    expect(screen.queryByRole('button', { name: 'Delete enrollment' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Withdraw/ })).not.toBeInTheDocument();
  });

  it('B1230-AC7 a stored enrolment row keeps its delete', () => {
    enrollmentHooks.rows.splice(1);
    enrollmentHooks.rows[0].record_kind = 'enrolment';
    wrap(<EnrollmentsManager />);

    expect(screen.getByRole('button', { name: 'Delete enrollment' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Withdraw/ })).not.toBeInTheDocument();
  });
});
