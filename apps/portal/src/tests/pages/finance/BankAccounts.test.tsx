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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/finance/BankAccountDetailsDialog', () => ({
  BankAccountDetailsDialog: ({ children, ...props }: any) => <div data-testid="bankaccountdetailsdialog" {...props}>{children}</div>
}));

vi.mock('@/components/finance/ConnectBankAccountDialog', () => ({
  ConnectBankAccountDialog: ({ children, ...props }: any) => <div data-testid="connectbankaccountdialog" {...props}>{children}</div>
}));

vi.mock('@/pages/finance/BankAccountsStatsCards', () => ({
  BankAccountsStatsCards: (props: any) => <div data-testid="BankAccountsStatsCards">{props.children || 'BankAccountsStatsCards'}</div>
}));

vi.mock('@/pages/finance/BankTransactionsTable', () => ({
  BankTransactionsTable: (props: any) => <div data-testid="BankTransactionsTable">{props.children || 'BankTransactionsTable'}</div>
}));

import BankAccounts from '@/pages/finance/BankAccounts';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BankAccounts', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<BankAccounts />);
    expect(container).toBeTruthy();
  });
});
