import { afterEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { CirculationTab, OverdueTab } from '@/pages/support/librarian/CirculationTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// REAL backend row shape from GET /library/borrowings:
// the library_borrowings columns (borrowed_date / due_date / returned_date /
// status / borrower_type) plus the `include: { library_books: true }` relation.
// There is NO borrowed_at / issued_at / returned_at column and NO student/book
// include — the previous test fabricated those, which is why the crash shipped
// green. Feeding the real shape reproduces (and now guards against) the crash.
const activeLoan = {
  id: 'loan1',
  tenant_id: 't1',
  book_id: 'b1',
  borrower_type: 'student' as const,
  borrower_id: 'stud1',
  borrowed_date: '2026-04-01',
  due_date: '2099-04-30',
  returned_date: null,
  status: 'borrowed' as const,
  fine_amount: '0.00',
  fine_paid: false,
  issued_by: 'lib1',
  created_at: '2026-04-01',
  updated_at: '2026-04-01',
  library_books: { id: 'b1', title: 'Things Fall Apart' },
};

const returnedLoan = {
  ...activeLoan,
  id: 'loan2',
  book_id: 'b2',
  borrowed_date: '2026-03-01',
  due_date: '2026-03-15',
  returned_date: '2026-03-14',
  status: 'returned' as const,
  library_books: { id: 'b2', title: 'Arrow of God' },
};

const overdueLoan = {
  ...activeLoan,
  id: 'loan3',
  book_id: 'b3',
  borrowed_date: '2026-03-01',
  due_date: '2025-01-01',
  returned_date: null,
  status: 'borrowed' as const,
  library_books: { id: 'b3', title: 'Weep Not, Child' },
};

// A degenerate row with no library_books include and missing dates — the kind of
// shape that previously crashed via format(new Date(undefined)).
const sparseLoan = {
  ...activeLoan,
  id: 'loan4',
  library_books: null,
  borrowed_date: undefined as unknown as string,
};

describe('CirculationTab', () => {
  afterEach(() => vi.useRealTimers());

  it('renders without crashing', () => {
    const { container } = wrap(<CirculationTab recentLoans={[]} onReturn={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders empty state when no loans', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[]} onReturn={vi.fn()} />);
    expect(getByText('No loan records found')).toBeTruthy();
  });

  it('renders active loan book title', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[activeLoan]} onReturn={vi.fn()} />);
    expect(getByText('Things Fall Apart')).toBeTruthy();
  });

  it('renders a humanized borrower label (backend does not include a student record)', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[activeLoan]} onReturn={vi.fn()} />);
    expect(getByText('Student')).toBeTruthy();
  });

  it('renders the issued/due dates from borrowed_date + due_date without crashing (real backend shape)', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[activeLoan]} onReturn={vi.fn()} />);
    // date-fns "PP" format of 2026-04-01 / 2099-04-30
    expect(getByText(/Issued: Apr 1, 2026/)).toBeTruthy();
    expect(getByText(/Due: Apr 30, 2099/)).toBeTruthy();
  });

  it('does not crash and shows an em-dash when borrowed_date is missing and library_books is null', () => {
    const { getByText, container } = wrap(<CirculationTab recentLoans={[sparseLoan]} onReturn={vi.fn()} />);
    expect(container).toBeTruthy();
    expect(getByText('Untitled book')).toBeTruthy();
    expect(getByText(/Issued: —/)).toBeTruthy();
  });

  it('shows Returned badge for returned loan', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[returnedLoan]} onReturn={vi.fn()} />);
    expect(getByText('Returned')).toBeTruthy();
  });

  it('shows Active badge for active loan', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[activeLoan]} onReturn={vi.fn()} />);
    expect(getByText('Active')).toBeTruthy();
  });

  it('shows Overdue badge for overdue loan', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[overdueLoan]} onReturn={vi.fn()} />);
    expect(getByText('Overdue')).toBeTruthy();
  });

  it('uses the tenant day when the viewer is still on the prior day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T22:30:00.000Z'));
    const dueInViewerToday = { ...activeLoan, due_date: '2026-08-21' };

    // R121-15/R121-37 — INV-TIME-001: Nairobi is already Aug 22, so Aug 21
    // is overdue even though an America/Chicago viewer is still on Aug 21.
    const { getByText } = wrap(<CirculationTab recentLoans={[dueInViewerToday]} onReturn={vi.fn()} />);
    expect(getByText('Overdue')).toBeTruthy();
  });
});

describe('OverdueTab', () => {
  afterEach(() => vi.useRealTimers());

  it('renders without crashing', () => {
    const { container } = wrap(<OverdueTab overdueLoans={[]} onReturn={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders no overdue items state', () => {
    const { getByText } = wrap(<OverdueTab overdueLoans={[]} onReturn={vi.fn()} />);
    expect(getByText('No overdue items')).toBeTruthy();
  });

  it('renders overdue loan data', () => {
    const { getByText } = wrap(<OverdueTab overdueLoans={[overdueLoan]} onReturn={vi.fn()} />);
    expect(getByText('Weep Not, Child')).toBeTruthy();
  });

  it('counts whole overdue days against tenant today', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T22:30:00.000Z'));
    const dueInViewerToday = { ...activeLoan, due_date: '2026-08-21' };
    const { getByText } = wrap(<OverdueTab overdueLoans={[dueInViewerToday]} onReturn={vi.fn()} />);
    expect(getByText('1 day overdue')).toBeTruthy();
  });

  it('renders Mark Returned button for overdue items', () => {
    const { getByText } = wrap(<OverdueTab overdueLoans={[overdueLoan]} onReturn={vi.fn()} />);
    expect(getByText('Mark Returned')).toBeTruthy();
  });

  it('renders Send Reminder button for overdue items', () => {
    const { getByText } = wrap(<OverdueTab overdueLoans={[overdueLoan]} onReturn={vi.fn()} />);
    expect(getByText('Send Reminder')).toBeTruthy();
  });

  it('Send Reminder is disabled with a coming-soon tooltip, not a dead control (R29-03 regression)', () => {
    const { getByText } = wrap(<OverdueTab overdueLoans={[overdueLoan]} onReturn={vi.fn()} />);
    const reminderBtn = getByText('Send Reminder').closest('button') as HTMLButtonElement;
    expect(reminderBtn).toBeTruthy();
    expect(reminderBtn.disabled).toBe(true);
    expect(reminderBtn.getAttribute('title')).toContain('coming soon');
  });

  it('Mark Returned remains wired (fires onReturn) alongside the disabled reminder', () => {
    const onReturn = vi.fn();
    const { getByText } = wrap(<OverdueTab overdueLoans={[overdueLoan]} onReturn={onReturn} />);
    const markReturned = getByText('Mark Returned').closest('button') as HTMLButtonElement;
    markReturned.click();
    expect(onReturn).toHaveBeenCalledWith('loan3');
  });
});
