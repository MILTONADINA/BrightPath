import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const enrollmentReads = vi.hoisted(() => ({
  enrollments: {
    data: [{
      id: 'enrollment-1',
      status: 'enrolled',
      enrollment_date: '2026-01-15T00:00:00.000Z',
      students: { admission_number: 'ADM-1', profiles: { full_name: 'Amina Ali' } },
      class_sections: { name: 'Form 1A' },
    }],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  stats: { data: { total: 1, active: 1, pending: 0, withdrawn: 0 }, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => enrollmentReads.enrollments,
  useClassEnrollmentStats: () => enrollmentReads.stats,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="enrollment-error">{title}<button onClick={retry}>Retry</button></div>,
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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import EnrollmentManager from '@/pages/admin/EnrollmentManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EnrollmentManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enrollmentReads.enrollments.error = null;
    enrollmentReads.stats.error = null;
  });

  it('asks for a class id and shows no class KPIs or rows before one is entered', () => {
    wrap(<EnrollmentManager />);
    expect(screen.getByText('Enter Class ID')).toBeInTheDocument();
    expect(screen.getByText('Enter a class ID above to view enrollments.')).toBeInTheDocument();
    expect(screen.queryByText('Total Students')).toBeNull();
    expect(screen.queryByText('Jan 15, 2026')).toBeNull();
  });

  it('renders the enrollment_date returned by the class enrollment endpoint', () => {
    wrap(<EnrollmentManager />);

    fireEvent.change(screen.getByTestId('input'), { target: { value: 'class-1' } });

    expect(screen.getByText('Jan 15, 2026')).toBeTruthy();
  });

  it.each(['enrollments', 'stats'] as const)('renders and retries a %s rejection before class KPIs', (key) => {
    enrollmentReads[key].error = new Error(`${key} outage`);
    wrap(<EnrollmentManager />);
    fireEvent.change(screen.getByTestId('input'), { target: { value: 'class-1' } });
    expect(screen.getByTestId('enrollment-error')).toHaveTextContent('Enrollment data unavailable');
    expect(screen.queryByText('Total Students')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(enrollmentReads[key].refetch).toHaveBeenCalledTimes(1);
  });
});
