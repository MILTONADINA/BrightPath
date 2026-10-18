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

  it('renders without crashing', () => {
    const { container } = wrap(<EnrollmentsManager />);
    expect(container).toBeTruthy();
  });

  it('uses the paginated all-status class query', () => {
    wrap(<EnrollmentsManager />);

    expect(enrollmentHooks.useClassEnrollmentPage).toHaveBeenCalledWith('class-1', 1, 25);
  });

  it('renders every enrollment returned on the server page', () => {
    wrap(<EnrollmentsManager />);

    expect(screen.getByText('Withdrawn Learner')).toBeInTheDocument();
  });
});
