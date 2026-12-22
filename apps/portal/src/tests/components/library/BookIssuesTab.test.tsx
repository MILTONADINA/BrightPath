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

const fetchLibraryTransactions = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/library', () => ({
  fetchLibraryTransactions: (...args: unknown[]) => fetchLibraryTransactions(...args),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

import { BookIssuesTab } from '@/components/library/BookIssuesTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BookIssuesTab', () => {
  beforeEach(() => {
    qc.clear();
    vi.clearAllMocks();
    fetchLibraryTransactions.mockResolvedValue([]);
  });

  it('shows "No book transactions found" for an empty transaction list', async () => {
    wrap(<BookIssuesTab />);
    expect(await screen.findByText('No book transactions found')).toBeInTheDocument();
    expect(fetchLibraryTransactions).toHaveBeenCalledTimes(1);
  });

  it('shows the read error message instead of an empty list when transactions fail to load', async () => {
    fetchLibraryTransactions.mockRejectedValueOnce(new Error('library unavailable'));
    wrap(<BookIssuesTab />);
    expect(await screen.findByText('library unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No book transactions found')).toBeNull();
  });

  it('renders the backend-projected borrower identity instead of a UUID stand-in', async () => {
    fetchLibraryTransactions.mockResolvedValueOnce([{
      id: 'loan-1', transaction_type: 'student', issue_date: '2026-08-01',
      due_date: '2026-08-15', return_date: null, status: 'overdue',
      library_books: { id: 'book-1', title: 'Algebra', isbn: '111' },
      borrower: { id: 'student-uuid', type: 'student', name: 'Ada Obi', identifier: 'ADM-1', email: null, phone: null },
      student_name: 'Ada Obi', students: { id: 'student-uuid', admission_number: 'ADM-1' },
    }]);
    wrap(<BookIssuesTab />);
    expect(await screen.findByText('Ada Obi')).toBeInTheDocument();
    expect(screen.getByText('ADM-1')).toBeInTheDocument();
    expect(screen.queryByText('student-uuid')).toBeNull();
  });
});
