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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (val: number, currency?: string) => `${currency ?? 'UNSET'} ${val.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/types/database', () => ({}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: (props: any) => <div data-testid="loadingspinner" {...props} />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

import { BankTransactionsTable } from '@/pages/finance/BankTransactionsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockTransaction = {
  id: 'txn1',
  transaction_date: '2025-03-01T10:00:00Z',
  description: 'Fee Payment',
  type: 'credit',
  amount: 5000,
  balance_after: 10000,
  reference_number: 'REF001',
  bank_accounts: { name: 'Main Account', currency: 'USD' },
};

describe('BankTransactionsTable', () => {
  it('renders loading spinner when loading', () => {
    const { getByTestId } = wrap(
      <BankTransactionsTable transactions={undefined} isLoading={true} isExporting={false} onExport={vi.fn()} />
    );
    expect(getByTestId('loadingspinner')).toBeTruthy();
  });

  it('renders empty state when no transactions', () => {
    const { getByTestId } = wrap(
      <BankTransactionsTable transactions={[]} isLoading={false} isExporting={false} onExport={vi.fn()} />
    );
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders transactions table with data', () => {
    const { getByTestId, getByText } = wrap(
      <BankTransactionsTable
        transactions={[mockTransaction as any]}
        isLoading={false}
        isExporting={false}
        onExport={vi.fn()}
      />
    );
    expect(getByTestId('table')).toBeTruthy();
    expect(getByText(/USD 5,000/)).toBeTruthy();
  });

  it('renders export button', () => {
    const { getAllByTestId } = wrap(
      <BankTransactionsTable transactions={[]} isLoading={false} isExporting={false} onExport={vi.fn()} />
    );
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });

  it('renders without crashing', () => {
    const { container } = wrap(
      <BankTransactionsTable transactions={undefined} isLoading={false} isExporting={false} onExport={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });
});
