import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder }: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input data-testid="input" value={value} onChange={onChange} placeholder={placeholder} />
  )
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/finance/InvoicesTable', () => ({ default: ({ searchQuery }: { searchQuery: string }) => <div data-testid="invoicestable" data-search={searchQuery} /> }));

vi.mock('@/components/finance/PaymentsTable', () => ({ default: ({ searchQuery }: { searchQuery: string }) => <div data-testid="paymentstable" data-search={searchQuery} /> }));

vi.mock('@/components/fees/InvoiceDialog', () => ({
  CreateInvoiceDialog: ({ open }: { open: boolean }) => <div data-testid="createinvoicedialog" data-open={String(open)} />
}));

vi.mock('@/components/fees/BulkInvoiceDialog', () => ({
  BulkInvoiceDialog: ({ children, ...props }: any) => <div data-testid="bulkinvoicedialog" {...props}>{children}</div>
}));

vi.mock('@/components/finance/FinanceStats', () => ({ default: ({ children, ...props }: any) => <div data-testid="financestats" {...props}>{children}</div> }));

import InvoicesManagement from '@/pages/finance/InvoicesManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InvoicesManagement', () => {
  it('passes the typed search to both the invoices and payments tables', () => {
    wrap(<InvoicesManagement />);
    expect(screen.getByTestId('pageheader').getAttribute('title')).toBe('Fee Management & Invoicing');
    expect(screen.getByTestId('invoicestable').getAttribute('data-search')).toBe('');
    fireEvent.change(screen.getByPlaceholderText('Search by student name, invoice number...'), { target: { value: 'Ada' } });
    expect(screen.getByTestId('invoicestable').getAttribute('data-search')).toBe('Ada');
    expect(screen.getByTestId('paymentstable').getAttribute('data-search')).toBe('Ada');
  });

  it('opens the Create Invoice dialog only when Create Invoice is clicked', () => {
    wrap(<InvoicesManagement />);
    expect(screen.getByTestId('createinvoicedialog').getAttribute('data-open')).toBe('false');
    fireEvent.click(screen.getByText('Create Invoice'));
    expect(screen.getByTestId('createinvoicedialog').getAttribute('data-open')).toBe('true');
  });
});
