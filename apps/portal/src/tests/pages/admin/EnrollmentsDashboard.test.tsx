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

const mockEnrollments = { current: [] as Array<{ id: string; student_id: string; status?: string }> };

vi.mock('@/hooks/useEnrollments', () => ({
  useStudentEnrollments: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAllEnrollments: () => ({ data: mockEnrollments.current, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

import EnrollmentsDashboard from '@/pages/admin/EnrollmentsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EnrollmentsDashboard', () => {
  it('shows the Enrollments Dashboard header and the no-enrollments empty state for an empty read', () => {
    mockEnrollments.current = [];
    const { getByTestId, getByText, queryByTestId } = wrap(<EnrollmentsDashboard />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Enrollments Dashboard');
    expect(getByText('No enrollments')).toBeInTheDocument();
    expect(queryByTestId('table')).toBeNull();
  });

  it('counts canonical "enrolled" AND legacy "active" rows in the Active KPI', () => {
    mockEnrollments.current = [
      { id: 'e1', student_id: 's1', status: 'enrolled' },
      { id: 'e2', student_id: 's2', status: 'active' },
      { id: 'e3', student_id: 's3', status: 'withdrawn' },
    ];
    const { getAllByText } = wrap(<EnrollmentsDashboard />);
    // The "Active" KPI must render "2" (both enrolled + active), not 0.
    expect(getAllByText('2').length).toBeGreaterThan(0);
    // The "enrolled" row badge renders a success variant (not outline fallback).
    const enrolledBadge = getAllByText('enrolled').find(
      (el) => el.getAttribute('data-testid') === 'badge',
    );
    expect(enrolledBadge?.getAttribute('variant')).toBe('success');
  });
});
