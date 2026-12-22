import { afterEach, describe, it, expect, vi } from 'vitest';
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

const overdueRows = [
  { id: 'b1', book_id: 'bk1', borrower_type: 'student', borrower_id: 'student-1234-aaaa', due_date: '2026-01-01T00:00:00.000Z', borrowed_date: '2025-12-01T00:00:00.000Z', status: 'overdue', library_books: { id: 'bk1', title: 'Things Fall Apart' } },
  { id: 'b2', book_id: 'bk1', borrower_type: 'staff', borrower_id: 'staff-5678-bbbb', due_date: '2026-06-19T00:00:00.000Z', borrowed_date: '2026-06-01T00:00:00.000Z', status: 'overdue', library_books: { id: 'bk1', title: 'Things Fall Apart' } },
];

let mockOverdueData: any[] = [];
vi.mock('@/hooks/queries/useLibraryTransport', () => ({
  useOverdueBooks: () => ({ data: mockOverdueData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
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

import OverdueBooks from '@/pages/library/OverdueBooks';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OverdueBooks', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the Overdue Books header and a "No overdue books" empty state when nothing is overdue', () => {
    mockOverdueData = [];
    const { getByTestId, getByText, queryByTestId } = wrap(<OverdueBooks />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Overdue Books');
    expect(getByText('No overdue books')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('renders the real backend fields: book title from library_books and borrower from type+id (no blank columns)', () => {
    mockOverdueData = overdueRows;
    const { container, getAllByText } = wrap(<OverdueBooks />);
    // Book column reads library_books.title, not the non-existent book_title
    expect(getAllByText('Things Fall Apart').length).toBe(2);
    // Borrower column reads borrower_type + shortened borrower_id
    expect(container.textContent).toContain('student student-');
    expect(container.textContent).toContain('staff staff-56');
    // Borrower id is truncated to 8 chars (no full PII id)
    expect(container.textContent).not.toContain('student-1234-aaaa');
  });

  it('computes Books Affected from book_id (both rows are the same book => 1)', () => {
    mockOverdueData = overdueRows;
    const { getByText } = wrap(<OverdueBooks />);
    // Find the "Books Affected" stat card and read its numeric value from the
    // sibling CardContent. Both rows share book_id 'bk1' => 1 distinct book.
    const title = getByText('Books Affected');
    const card = title.closest('[data-testid="card"]');
    expect(card).toBeTruthy();
    const content = card?.querySelector('[data-testid="cardcontent"]');
    expect(content?.textContent?.trim()).toBe('1');
  });

  it('R121-35 / INV-TIME-001: buckets and labels age by tenant calendar days', () => {
    vi.useFakeTimers();
    // Nairobi has reached June 21, although fewer than 15 elapsed UTC days
    // have passed since the @db.Date wire instant for June 6.
    vi.setSystemTime(new Date('2026-06-20T21:30:00.000Z'));
    mockOverdueData = [{
      id: 'b-boundary', book_id: 'bk1', borrower_type: 'student',
      borrower_id: 'student-1234', due_date: '2026-06-06T00:00:00.000Z',
      borrowed_date: '2026-05-20T00:00:00.000Z', status: 'overdue',
      library_books: { id: 'bk1', title: 'Calendar Arithmetic' },
    }];

    const { getByText } = wrap(<OverdueBooks />);
    const criticalCard = getByText('Critical (14+ days)').closest('[data-testid="card"]');
    expect(criticalCard?.querySelector('[data-testid="cardcontent"]')?.textContent?.trim()).toBe('1');
    expect(getByText('15 days')).toBeTruthy();
  });
});
