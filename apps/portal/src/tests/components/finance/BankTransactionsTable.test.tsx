import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('date-fns', () => ({
  format: (date: Date, fmt: string) => '2024-01-15',
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/TrendingDown', () => ({ default: () => <span data-testid="trending-down" /> }));
vi.mock('@mui/icons-material/TrendingUp', () => ({ default: () => <span data-testid="trending-up" /> }));

import { BankTransactionsTable } from '@/components/finance/BankTransactionsTable';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const mockTransactions = [
  {
    id: 'txn-1',
    transaction_date: '2024-01-15T10:00:00Z',
    description: 'School fees payment',
    type: 'credit',
    amount: 5000,
    balance_after: 55000,
    reference_number: 'REF-001',
    category: 'fees',
    is_reconciled: true,
  },
  {
    id: 'txn-2',
    transaction_date: '2024-01-14T09:00:00Z',
    description: 'Bank charges',
    type: 'debit',
    amount: 200,
    balance_after: 50000,
    reference_number: 'REF-002',
    category: 'charges',
    is_reconciled: false,
  },
];

describe('BankTransactionsTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(
      <BankTransactionsTable transactions={mockTransactions} currency="KES" />
    );
    expect(container).toBeTruthy();
  });

  it('renders empty table with no transactions', () => {
    const { container } = wrap(
      <BankTransactionsTable transactions={[]} currency="KES" />
    );
    expect(container).toBeTruthy();
  });

  it('shows Date column header', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Date')).toBeInTheDocument();
  });

  it('shows Description column header', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Description')).toBeInTheDocument();
  });

  it('shows Reference column header', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Reference')).toBeInTheDocument();
  });

  it('shows Amount column header', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Amount')).toBeInTheDocument();
  });

  it('shows Balance column header', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Balance')).toBeInTheDocument();
  });

  it('shows Status column header', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  it('renders transaction descriptions', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('School fees payment')).toBeInTheDocument();
    expect(screen.getByText('Bank charges')).toBeInTheDocument();
  });

  it('renders reference numbers', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('REF-001')).toBeInTheDocument();
    expect(screen.getByText('REF-002')).toBeInTheDocument();
  });

  it('shows Reconciled badge for reconciled transactions', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Reconciled')).toBeInTheDocument();
  });

  it('shows Pending badge for unreconciled transactions', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it('renders trending up icon for credit transactions', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getAllByTestId('trending-up').length).toBeGreaterThan(0);
  });

  it('renders trending down icon for debit transactions', () => {
    wrap(<BankTransactionsTable transactions={mockTransactions} currency="KES" />);
    expect(screen.getAllByTestId('trending-down').length).toBeGreaterThan(0);
  });

  it('shows N/A for missing description', () => {
    const txn = [{ ...mockTransactions[0], description: null }];
    wrap(<BankTransactionsTable transactions={txn} currency="KES" />);
    expect(screen.getByText('N/A')).toBeInTheDocument();
  });
});
