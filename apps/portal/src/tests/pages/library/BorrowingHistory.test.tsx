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

// Real GET /library/borrowings shape: borrowed_date/due_date/returned_date +
// library_books relation, no borrower/name include. One open loan (returned_date
// null) so the guarded date formatter is exercised.
const borrowingRow = {
  id: 'b1', tenant_id: 't1', book_id: 'bk1', borrower_type: 'student', borrower_id: 'stu-42',
  borrowed_date: '2026-01-05', due_date: '2026-01-19', returned_date: null, status: 'borrowed',
  fine_amount: 0, fine_paid: false, issued_by: 'u1', created_at: '2026-01-05', updated_at: '2026-01-05',
  library_books: { id: 'bk1', title: 'Things Fall Apart' },
};

vi.mock('@/hooks/queries/useLibraryTransport', () => ({
  useBorrowingHistory: () => ({ data: [borrowingRow], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import BorrowingHistory from '@/pages/library/BorrowingHistory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BorrowingHistory', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<BorrowingHistory />);
    expect(container).toBeTruthy();
  });

  it('renders a real borrowing row without throwing on missing/renamed date fields', () => {
    // Regression: the page previously read borrowed_at/returned_at/book_title,
    // which are undefined on the real row -> new Date(undefined) -> date-fns
    // "Invalid time value" RangeError that crashed the whole page.
    const { getByText, queryAllByText } = wrap(<BorrowingHistory />);
    // Book title comes from library_books.title, not book_title.
    expect(getByText('Things Fall Apart')).toBeTruthy();
    // Borrower resolves from borrower_id (no name include on the row).
    expect(getByText('stu-42')).toBeTruthy();
    // borrowed_date & due_date format to real dates (timezone-robust match);
    // open loan returned_date is null -> dash, and no "Invalid time value" throw.
    expect(queryAllByText(/^[A-Z][a-z]{2} \d{1,2}, 2026$/).length).toBeGreaterThanOrEqual(2);
    expect(queryAllByText('-').length).toBeGreaterThan(0);
  });
});
