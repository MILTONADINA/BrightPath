import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const bankTransactionsSpy = vi.fn();
const bankReads = vi.hoisted(() => ({ accountsError: null as Error | null, transactionsError: null as Error | null }));

vi.mock('@/hooks/useBankAccounts', () => ({
  useBankAccounts: () => ({
    data: [
      { id: 'acc-1', tenant_id: 't1', account_name: 'Operations', account_number: '12345678', bank_name: 'Equity', is_primary: true, balance: 1000, created_at: '2026-01-01' },
      { id: 'acc-2', tenant_id: 't1', account_name: 'Payroll', account_number: '87654321', bank_name: 'KCB', is_primary: false, balance: 500, created_at: '2026-01-01' },
    ],
    isLoading: false, error: bankReads.accountsError, refetch: vi.fn(),
  }),
  useBankTransactions: (accountId?: string) => {
    bankTransactionsSpy(accountId);
    return {
      data: [
        { id: 'tx-1', account_id: 'acc-1', type: 'credit', amount: 250, description: 'Fee payment', balance_after: 1250, transaction_date: '2026-02-01', created_at: '2026-02-01' },
        { id: 'tx-2', account_id: 'acc-1', type: 'debit', amount: 80, description: 'Supplies', balance_after: 1170, transaction_date: '2026-02-02', created_at: '2026-02-02' },
      ],
      isLoading: false, error: bankReads.transactionsError, refetch: vi.fn(),
    };
  },
  useSyncBankAccount: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="errorstate">{title}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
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

import BankAccountsPage from '@/pages/finance/BankAccountsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  bankReads.accountsError = null;
  bankReads.transactionsError = null;
});

describe('BankAccountsPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<BankAccountsPage />);
    expect(container).toBeTruthy();
  });

  it('passes the first account id to useBankTransactions so the transactions card is populated', () => {
    bankTransactionsSpy.mockClear();
    const { getByText } = wrap(<BankAccountsPage />);
    // Selector defaults to the first account rather than calling with no id (dead card).
    expect(bankTransactionsSpy).toHaveBeenCalledWith('acc-1');
    // Real BankTransaction shape (type + description) renders, not the old transaction_type.
    expect(getByText('Fee payment')).toBeTruthy();
    expect(getByText('credit')).toBeTruthy();
  });

  it('does not present backend placeholder balances as real dollar amounts', () => {
    const { getAllByText, getByText, queryByText } = wrap(<BankAccountsPage />);

    // Guard against a vacuous balance assertion: both configured accounts rendered.
    expect(getAllByText('Operations').length).toBeGreaterThan(0);
    expect(getAllByText('Payroll').length).toBeGreaterThan(0);
    expect(getAllByText('2').length).toBeGreaterThan(0);
    expect(getAllByText('Unavailable')).toHaveLength(3);
    expect(queryByText('$1,500')).toBeNull();
    expect(queryByText('$1,000')).toBeNull();
    expect(queryByText('$500')).toBeNull();
  });

  it.each(['accountsError', 'transactionsError'] as const)('renders an error instead of bank zeroes when %s is set', (read) => {
    bankReads[read] = new Error('offline');
    const { getByTestId, queryByText } = wrap(<BankAccountsPage />);
    expect(getByTestId('errorstate')).toHaveTextContent('Failed to load');
    expect(queryByText('Total Accounts')).toBeNull();
    expect(queryByText('No transactions')).toBeNull();
  });
});
