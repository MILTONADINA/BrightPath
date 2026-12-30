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

const departmentPageHook = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useDepartments', () => ({
  useDepartmentPage: (...args: unknown[]) => departmentPageHook(...args),
}));

const emptyPage = () => ({
    data: {
      data: [],
      meta: { total: 0, page: 1, limit: 25, hasMore: false },
      summary: { total: 0, withHeads: 0, vacant: 0 },
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  });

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

import DepartmentsManager from '@/pages/admin/DepartmentsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DepartmentsManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    departmentPageHook.mockReturnValue(emptyPage());
  });

  it('requests the first department page and shows the no-departments empty state when it is empty', () => {
    wrap(<DepartmentsManager />);
    expect(departmentPageHook).toHaveBeenCalledWith(1);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Departments');
    expect(screen.getByText('No departments')).toBeInTheDocument();
  });

  it('requests a later server page for a 101-department register', () => {
    departmentPageHook.mockReturnValue({
      data: {
        data: [{ id: 'd1', name: 'Accounting', code: 'ACC', head_id: null }],
        meta: { total: 101, page: 1, limit: 25, hasMore: true },
        summary: { total: 101, withHeads: 50, vacant: 51 },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    wrap(<DepartmentsManager />);

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));

    expect(departmentPageHook).toHaveBeenLastCalledWith(2);
    expect(screen.getAllByText('101').length).toBeGreaterThan(0);
  });
});
