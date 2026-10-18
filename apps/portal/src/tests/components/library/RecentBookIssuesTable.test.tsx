import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('date-fns', () => ({
  format: (date: Date, fmt: string) => {
    if (!(date instanceof Date) || isNaN(date.getTime())) return 'Invalid Date';
    return date.toLocaleDateString();
  },
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} data-size={size} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableCell: ({ children, colSpan, ...props }: any) => <td colSpan={colSpan} {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

import { RecentBookIssuesTable } from '@/components/library/RecentBookIssuesTable';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleTransactions = [
  {
    id: 'tx1',
    status: 'issued',
    issue_date: '2025-01-10T00:00:00Z',
    due_date: '2025-01-24T00:00:00Z',
    student: { profile: { full_name: 'John Kamau' }, admission_number: '2025/001' },
    book: { title: 'Mathematics for Secondary Schools' },
  },
  {
    id: 'tx2',
    status: 'returned',
    issue_date: '2025-01-05T00:00:00Z',
    due_date: '2025-01-19T00:00:00Z',
    student: { profile: { full_name: 'Sarah Wanjiku' }, admission_number: '2025/002' },
    book: { title: 'Things Fall Apart' },
  },
];

describe('RecentBookIssuesTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<RecentBookIssuesTable today="2025-02-01" transactions={[]} />);
    expect(container).toBeTruthy();
  });

  it('renders the table element', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={[]} />);
    expect(screen.getByTestId('table')).toBeDefined();
  });

  it('renders column headers', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={[]} />);
    expect(screen.getByText('Student')).toBeDefined();
    expect(screen.getByText('Book')).toBeDefined();
    expect(screen.getByText('Issue Date')).toBeDefined();
    expect(screen.getByText('Due Date')).toBeDefined();
    expect(screen.getByText('Status')).toBeDefined();
    expect(screen.getByText('Actions')).toBeDefined();
  });

  it('renders empty state message when no transactions', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={[]} />);
    expect(screen.getByText('No book issues yet')).toBeDefined();
  });

  it('renders transaction rows', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={sampleTransactions} />);
    expect(screen.getByText('John Kamau')).toBeDefined();
    expect(screen.getByText('Sarah Wanjiku')).toBeDefined();
  });

  it('renders student admission numbers', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={sampleTransactions} />);
    expect(screen.getByText('2025/001')).toBeDefined();
    expect(screen.getByText('2025/002')).toBeDefined();
  });

  it('renders book titles', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={sampleTransactions} />);
    expect(screen.getByText('Mathematics for Secondary Schools')).toBeDefined();
    expect(screen.getByText('Things Fall Apart')).toBeDefined();
  });

  it('renders status badges', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={sampleTransactions} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('renders Return button for non-returned transactions when onReturn is provided', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={sampleTransactions} onReturn={vi.fn()} />);
    expect(screen.getByText('Return')).toBeDefined();
  });

  it('does not render Return button when no onReturn handler is provided', () => {
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={sampleTransactions} />);
    expect(screen.queryByText('Return')).toBeNull();
  });

  it('does not render Return button for returned transactions', () => {
    const returnedOnly = [sampleTransactions[1]];
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={returnedOnly} onReturn={vi.fn()} />);
    expect(screen.queryByText('Return')).toBeNull();
  });

  it('calls onReturn with the transaction id when Return is clicked', () => {
    const onReturn = vi.fn();
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={[sampleTransactions[0]]} onReturn={onReturn} />);
    fireEvent.click(screen.getByText('Return'));
    expect(onReturn).toHaveBeenCalledWith('tx1');
  });

  it('disables the Return button while a return is pending', () => {
    wrap(
      <RecentBookIssuesTable today="2025-02-01"
        transactions={[sampleTransactions[0]]}
        onReturn={vi.fn()}
        isReturning
      />,
    );
    expect((screen.getByText('Return') as HTMLButtonElement).disabled).toBe(true);
  });

  it('derives status from the backend returned_date / due_date shape', () => {
    const backendShape = [
      {
        id: 'b1',
        due_date: '2024-01-15T00:00:00Z', // past due, not returned -> overdue
        borrowed_date: '2024-01-01T00:00:00Z',
        returned_date: null,
        library_books: { title: 'Backend Book' },
      },
    ];
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={backendShape} onReturn={vi.fn()} />);
    expect(screen.getByText('Backend Book')).toBeDefined();
    expect(screen.getByText('overdue')).toBeDefined();
    expect(screen.getByTestId('badge').getAttribute('data-variant')).toBe('destructive');
  });

  it('renders an explicit unavailable marker for missing borrower identity', () => {
    const noNameTx = [
      {
        id: 'tx3',
        status: 'issued',
        issue_date: '2025-01-10T00:00:00Z',
        due_date: '2025-01-24T00:00:00Z',
        student: { profile: {} },
        book: { title: 'Chemistry Guide' },
      },
    ];
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={noNameTx} />);
    expect(screen.getByText('Identity unavailable')).toBeDefined();
    expect(screen.getByText('—')).toBeDefined();
  });

  it('uses overdue status for issued and past due date', () => {
    const overdueTx = [
      {
        id: 'tx4',
        status: 'issued',
        issue_date: '2024-01-01T00:00:00Z',
        due_date: '2024-01-15T00:00:00Z', // past due
        student: { profile: { full_name: 'Overdue Student' }, admission_number: '2024/010' },
        book: { title: 'Old Book' },
      },
    ];
    wrap(<RecentBookIssuesTable today="2025-02-01" transactions={overdueTx} />);
    const badge = screen.getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('destructive');
  });

  it('keeps a due-today @db.Date active for the supplied tenant day', () => {
    const dueToday = [{
      id: 'today-1',
      due_date: '2026-08-21T00:00:00.000Z',
      returned_date: null,
      library_books: { title: 'Due Today' },
    }];

    wrap(
      <RecentBookIssuesTable
        today="2026-08-21"
        transactions={dueToday}
      />,
    );

    // R121-37 — INV-TIME-001: the due day has not passed.
    expect(screen.getByText('active')).toBeDefined();
    expect(screen.queryByText('overdue')).toBeNull();
  });
});
