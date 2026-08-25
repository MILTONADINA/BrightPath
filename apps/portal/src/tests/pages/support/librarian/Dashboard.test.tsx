import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const borrowMutate = vi.fn();
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Atlantic/Cape_Verde' },
    isLoading: false,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Library data unavailable</button>,
}));

// Student picker source — the dialog renders a Select over the tenant's students
// and submits the chosen student's UUID (NOT a typed admission number).
vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => ({
    ...reads,
    data: [
      { id: '11111111-1111-1111-1111-111111111111', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM/2024/001' },
    ],
  }),
}));

vi.mock('@/hooks/queries/useLibrary', () => ({
  useLibraryStats: () => ({
    ...reads,
    data: {
      totalTitles: 800,
      totalBooks: 1200,
      availableBooks: 1155,
      issuedBooks: 45,
      totalBorrowed: 45,
      overdueBorrowings: 0,
      pendingFinesCount: 0,
      pendingFinesAmount: 0,
      totalTransactions: 45,
      activeIssues: 45,
      overdueBooks: 0,
      uniqueBorrowers: 38,
      circulationRate: '3.8%',
    },
    isLoading: false,
  }),
  useLibraryBooks: () => ({
    ...reads,
    data: [
      { id: 'b1', title: 'Things Fall Apart', author: 'Chinua Achebe', isbn: '978-0', category: 'Fiction', available_copies: 3, total_copies: 5 },
    ],
    isLoading: false,
  }),
  // Real GET /library/borrowings row shape: library_borrowings columns plus the
  // `include: { library_books: true }` relation. No borrowed_at/issued_at/
  // returned_at columns and no student include.
  useLibraryBorrowings: () => ({
    ...reads,
    data: [
      {
        id: 'loan1',
        tenant_id: 't1',
        book_id: 'b1',
        borrower_type: 'student',
        borrower_id: 'stud1',
        borrowed_date: '2026-04-01',
        due_date: '2026-04-30',
        returned_date: null,
        status: 'borrowed',
        library_books: { id: 'b1', title: 'Things Fall Apart' },
      },
    ],
  }),
  useOverdueBooks: () => ({ data: [], ...reads }),
  useBorrowBook: () => ({ mutate: borrowMutate, isPending: false }),
  useReturnBook: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/support/librarian/CatalogTab', () => ({
  CatalogTab: ({ catalog, onIssueBook }: any) => (
    <div data-testid="catalog-tab">
      {catalog?.map((b: any) => (
        <button key={b.id} data-testid={`issue-${b.id}`} onClick={() => onIssueBook(b)}>{b.title}</button>
      ))}
    </div>
  ),
}));

vi.mock('@/pages/support/librarian/CirculationTab', () => ({
  CirculationTab: ({ recentLoans }: any) => <div data-testid="circulation-tab">{recentLoans?.map((l: any) => <span key={l.id}>{l.library_books?.title}</span>)}</div>,
  OverdueTab: ({ overdueLoans }: any) => <div data-testid="overdue-tab">{overdueLoans?.length === 0 ? 'No overdue items' : null}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

// A native <select> backed mock so tests can drive onValueChange. The borrower
// picker stores the student's UUID as the value.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="select" value={value} onChange={(e) => onValueChange?.(e.target.value)}>
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

import LibrarianDashboard from '@/pages/support/librarian/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LibrarianDashboard', () => {
  beforeEach(() => {
    borrowMutate.mockClear();
    reads.error = null;
    reads.refetch.mockClear();
  });

  afterEach(() => vi.useRealTimers());

  it('renders an outage instead of zero inventory and empty loan claims', () => {
    reads.error = new Error('library offline');
    const { getByTestId, queryByText } = wrap(<LibrarianDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(5);
    expect(queryByText('Total Books')).toBeNull();
    expect(queryByText('No overdue items')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<LibrarianDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<LibrarianDashboard />);
    expect(getByText('Librarian Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText } = wrap(<LibrarianDashboard />);
    expect(getByText('Total Books')).toBeTruthy();
    expect(getByText('Active Loans')).toBeTruthy();
    expect(getByText('Overdue Items')).toBeTruthy();
    expect(getByText('Active Borrowers')).toBeTruthy();
  });

  it('renders the backend uniqueBorrowers key as Active Borrowers', () => {
    const { getByText } = wrap(<LibrarianDashboard />);
    const borrowersCard = getByText('Active Borrowers').closest(
      '[data-testid="card"]',
    );
    expect(borrowersCard).toHaveTextContent('38');
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<LibrarianDashboard />);
    expect(getByTestId('tab-catalog')).toBeTruthy();
    expect(getByTestId('tab-circulation')).toBeTruthy();
    expect(getByTestId('tab-overdue')).toBeTruthy();
    expect(getByTestId('tab-reports')).toBeTruthy();
  });

  it('renders CatalogTab with book data', () => {
    const { getAllByText } = wrap(<LibrarianDashboard />);
    // Book title appears in CatalogTab mock and CirculationTab mock
    expect(getAllByText('Things Fall Apart').length).toBeGreaterThan(0);
  });

  it('renders Add Book button', () => {
    const { getByText } = wrap(<LibrarianDashboard />);
    expect(getByText('Add Book')).toBeTruthy();
  });

  it('renders Reports button', () => {
    const { getAllByText } = wrap(<LibrarianDashboard />);
    // Reports appears as button and inside reports tab content
    expect(getAllByText('Reports').length).toBeGreaterThan(0);
  });

  it('does not show overdue alert when overdueBorrowings is 0', () => {
    const { queryAllByText } = wrap(<LibrarianDashboard />);
    // Alert banner text includes "Overdue Item" followed by count; with 0 it should not appear
    const matches = queryAllByText(/\d+ Overdue Item/);
    expect(matches.length).toBe(0);
  });

  it('issues a book with borrower_type "student" and the selected student UUID', () => {
    vi.useFakeTimers();
    // 00:30 UTC is still Aug 22 for this UTC-1 tenant. A fourteen-day loan
    // therefore ends Sep 5, regardless of the viewer/device timezone.
    vi.setSystemTime(new Date('2026-08-23T00:30:00.000Z'));
    const { getByTestId, getAllByTestId, getAllByText } = wrap(<LibrarianDashboard />);
    // Open the Issue dialog for book b1.
    fireEvent.click(getByTestId('issue-b1'));
    // Select the student in the borrower picker (first Select; value = student UUID).
    fireEvent.change(getAllByTestId('select')[0], {
      target: { value: '11111111-1111-1111-1111-111111111111' },
    });
    // Submit.
    const issueButtons = getAllByText('Issue Book');
    fireEvent.click(issueButtons[issueButtons.length - 1]);

    expect(borrowMutate).toHaveBeenCalledTimes(1);
    const payload = borrowMutate.mock.calls[0][0];
    expect(payload).toMatchObject({
      book_id: 'b1',
      borrower_type: 'student',
      student_id: '11111111-1111-1111-1111-111111111111',
    });
    expect(payload.due_date).toBe('2026-09-05');
  });
});
