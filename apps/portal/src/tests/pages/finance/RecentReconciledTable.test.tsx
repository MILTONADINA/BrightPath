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

vi.mock('@/lib/utils', () => ({
  formatCurrency: (value: unknown, currency: string) =>
    `${currency}:${String(value).replace(/\.00$/, '')}`,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

import { RecentReconciledTable } from '@/pages/finance/RecentReconciledTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockPayment = {
  id: 'p1',
  receipt_number: 'REC001',
  payment_reference: 'MPESA123',
  amount: '5000.00',
  currency: 'USD',
  payment_date: '2025-03-01',
  students: { first_name: 'Jane', last_name: 'Doe', admission_number: 'ADM001' },
  invoices: { invoice_number: 'INV001' },
};

describe('RecentReconciledTable', () => {
  it('renders nothing when empty', () => {
    const { container } = wrap(<RecentReconciledTable payments={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders table when payments exist', () => {
    const { getByTestId } = wrap(<RecentReconciledTable payments={[mockPayment]} />);
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders student names', () => {
    const { container } = wrap(<RecentReconciledTable payments={[mockPayment]} />);
    expect(container.textContent).toContain('Jane Doe');
  });

  it('renders M-Pesa reference', () => {
    const { container } = wrap(<RecentReconciledTable payments={[mockPayment]} />);
    expect(container.textContent).toContain('MPESA123');
  });

  it('renders multiple payments', () => {
    const payments = [
      { ...mockPayment, id: 'p1' },
      { ...mockPayment, id: 'p2', receipt_number: 'REC002' },
    ];
    const { getAllByTestId } = wrap(<RecentReconciledTable payments={payments} />);
    expect(getAllByTestId('tablerow').length).toBeGreaterThanOrEqual(2);
  });

  it('labels each amount with its row currency and never invents KES', () => {
    const { getByText, queryByText } = wrap(
      <RecentReconciledTable payments={[
        mockPayment,
        { ...mockPayment, id: 'p-unknown', currency: null },
      ]} />,
    );
    expect(getByText('USD:5000')).toBeTruthy();
    expect(getByText('Currency unavailable')).toBeTruthy();
    expect(queryByText(/KES/)).toBeNull();
  });
});
