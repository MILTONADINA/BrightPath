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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('date-fns', () => ({
  format: () => 'Jan 01, 2024',
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/lib/api/financial', () => ({
  fetchBankAccountById: vi.fn().mockResolvedValue({
    id: 'acc-1',
    bank_name: 'Equity Bank',
    account_number: '1234567890',
    account_type: 'checking',
    balance: 50000,
    currency: 'NGN',
    is_active: true,
    last_sync_at: '2024-01-15T10:00:00Z',
  }),
}));

vi.mock('@/hooks/useBankAccounts', async () => {
  const actual = await vi.importActual('@/hooks/useBankAccounts');
  return {
    ...actual,
    useBankTransactions: () => ({ data: [], isLoading: false }),
    useSyncBankAccount: () => ({ mutate: vi.fn(), isPending: false }),
  };
});

vi.mock('@/lib/excel-utils', () => ({
  exportToExcel: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/components/finance/BankTransactionsTable', () => ({
  BankTransactionsTable: ({ transactions, currency }: any) => (
    <div data-testid="bank-transactions-table">
      Transactions: {transactions.length}, Currency: {currency}
    </div>
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Download', () => ({ default: () => <span data-testid="download-icon" /> }));
vi.mock('@mui/icons-material/Refresh', () => ({ default: () => <span data-testid="refresh-icon" /> }));

import { BankAccountDetailsDialog } from '@/components/finance/BankAccountDetailsDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  accountId: 'acc-1',
  accountName: 'Equity Bank Account',
};

describe('BankAccountDetailsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<BankAccountDetailsDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<BankAccountDetailsDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Account Details title with account name', () => {
    wrap(<BankAccountDetailsDialog {...defaultProps} />);
    expect(screen.getByText('Account Details: Equity Bank Account')).toBeInTheDocument();
  });

  it('shows dialog description', () => {
    wrap(<BankAccountDetailsDialog {...defaultProps} />);
    expect(screen.getByText(/View account information/i)).toBeInTheDocument();
  });

  it('renders the balance in the bank account currency', async () => {
    wrap(<BankAccountDetailsDialog {...defaultProps} />);
    expect(await screen.findByText('NGN 50000.00')).toBeInTheDocument();
    expect(screen.queryByText(/KES 50000\.00/)).not.toBeInTheDocument();
  });

  it('shows loading spinner initially', () => {
    wrap(<BankAccountDetailsDialog {...defaultProps} />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('shows Close button', () => {
    wrap(<BankAccountDetailsDialog {...defaultProps} />);
    expect(screen.getByText('Close')).toBeInTheDocument();
  });

  it('calls onOpenChange(false) when Close clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<BankAccountDetailsDialog {...defaultProps} onOpenChange={onOpenChange} />);
    screen.getByText('Close').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
