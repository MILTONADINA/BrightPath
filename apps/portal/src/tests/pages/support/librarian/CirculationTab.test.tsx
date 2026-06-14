import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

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

const activeLoan = {
  id: 'loan1',
  borrowed_at: '2026-04-01',
  issued_at: '2026-04-01',
  due_date: '2099-04-30',
  returned_at: null,
  book: { title: 'Things Fall Apart' },
  library_books: { title: 'Things Fall Apart' },
  student: { first_name: 'Alice', last_name: 'Kamau' },
};

const returnedLoan = {
  id: 'loan2',
  borrowed_at: '2026-03-01',
  issued_at: '2026-03-01',
  due_date: '2026-03-15',
  returned_at: '2026-03-14',
  book: { title: 'Arrow of God' },
  library_books: { title: 'Arrow of God' },
  student: { first_name: 'Bob', last_name: 'Osei' },
};

const overdueLoan = {
  id: 'loan3',
  borrowed_at: '2026-03-01',
  issued_at: '2026-03-01',
  due_date: '2025-01-01',
  returned_at: null,
  book: { title: 'Weep Not, Child' },
  library_books: { title: 'Weep Not, Child' },
  student: { first_name: 'Carol', last_name: 'Mwangi' },
};

describe('CirculationTab', () => {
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

  it('renders borrower name', () => {
    const { getByText } = wrap(<CirculationTab recentLoans={[activeLoan]} onReturn={vi.fn()} />);
    expect(getByText('Alice Kamau')).toBeTruthy();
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
});

describe('OverdueTab', () => {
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
