import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

const linksFx = vi.hoisted(() => ({
  read: vi.fn(),
  deleteMutate: vi.fn(),
  data: [] as Array<Record<string, unknown>>,
}));
vi.mock('@/hooks/useParentStudentLinks', () => ({
  useParentStudentLinks: (userId: string) => {
    linksFx.read(userId);
    return { data: linksFx.data, isLoading: false, error: null };
  },
  useDeleteParentStudentLink: () => ({ mutate: linksFx.deleteMutate, isPending: false }),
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

import ParentStudentLinksPage from '@/pages/parent/ParentStudentLinksPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ParentStudentLinksPage', () => {
  beforeEach(() => {
    linksFx.read.mockClear();
    linksFx.deleteMutate.mockClear();
    linksFx.data = [];
  });

  it('reads the signed-in parent\'s links and shows the No linked students empty state', () => {
    wrap(<ParentStudentLinksPage />);
    expect(linksFx.read).toHaveBeenCalledWith('u1');
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Linked Students');
    expect(screen.getByText('0 linked students')).toBeInTheDocument();
    expect(screen.getByText('No linked students')).toBeInTheDocument();
    expect(screen.queryByTestId('table')).toBeNull();
  });

  it('lists a linked student with name, admission number and permission counts, deleting nothing on render', () => {
    linksFx.data = [{
      id: 'link-1', relationship: 'mother', is_primary: true, can_view_grades: true,
      can_view_fees: false, can_make_payments: true,
      students: { first_name: 'Amina', last_name: 'Otieno', admission_number: 'ADM-9' },
    }];
    wrap(<ParentStudentLinksPage />);
    expect(screen.getByText('Amina Otieno (ADM-9)')).toBeInTheDocument();
    expect(screen.getByText('1 linked students')).toBeInTheDocument();
    expect(screen.getByText('Can Pay').closest('[data-testid="card"]')).toHaveTextContent(/^Can Pay1$/);
    expect(linksFx.deleteMutate).not.toHaveBeenCalled();
  });
});
