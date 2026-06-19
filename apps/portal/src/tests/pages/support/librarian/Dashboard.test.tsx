import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useLibrary', () => ({
  useLibraryStats: () => ({
    data: { totalBooks: 1200, activeLoans: 45, overdueItems: 0, activeBorrowers: 38, totalBorrowed: 45, overdueBorrowings: 0 },
    isLoading: false,
  }),
  useLibraryBooks: () => ({
    data: [
      { id: 'b1', title: 'Things Fall Apart', author: 'Chinua Achebe', isbn: '978-0', category: 'Fiction', available_copies: 3, total_copies: 5 },
    ],
    isLoading: false,
  }),
  // Real GET /library/borrowings row shape: library_borrowings columns plus the
  // `include: { library_books: true }` relation. No borrowed_at/issued_at/
  // returned_at columns and no student include.
  useLibraryBorrowings: () => ({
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
  useOverdueBooks: () => ({ data: [] }),
  useBorrowBook: () => ({ mutate: vi.fn(), isPending: false }),
  useReturnBook: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/support/librarian/CatalogTab', () => ({
  CatalogTab: ({ catalog }: any) => <div data-testid="catalog-tab">{catalog?.map((b: any) => <span key={b.id}>{b.title}</span>)}</div>,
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import LibrarianDashboard from '@/pages/support/librarian/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LibrarianDashboard', () => {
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

  it('does not show overdue alert when overdueItems is 0', () => {
    const { queryAllByText } = wrap(<LibrarianDashboard />);
    // Alert banner text includes "Overdue Item" followed by count; with 0 it should not appear
    const matches = queryAllByText(/\d+ Overdue Item/);
    expect(matches.length).toBe(0);
  });
});
