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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({ format: () => '2026-01-01' }));

vi.mock('@/lib/constants/finance', () => ({
  INVOICE_STATUS: { PAID: 'paid', PARTIAL: 'partial', PENDING: 'pending', OVERDUE: 'overdue', DRAFT: 'draft', CANCELLED: 'cancelled' },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ title }: any) => <div data-testid="empty-state">{title}</div>,
}));

vi.mock('@mui/icons-material/CreditCard', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Download', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Smartphone', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Description', () => ({ default: () => <svg /> }));

import { InvoicesDesktopTable } from '@/components/finance/InvoicesDesktopTable';
import { formatCurrency } from '@/lib/utils';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleInvoice = {
  id: 'inv-1',
  invoice_number: 'INV-001',
  student_id: 'stu-1',
  total_amount: 10000,
  paid_amount: 4000,
  currency: 'KES',
  due_date: '2026-03-01',
  status: 'pending',
  students: { first_name: 'Alice', last_name: 'Wanjiku', admission_number: 'ADM001' },
};

describe('InvoicesDesktopTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <InvoicesDesktopTable invoices={[]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows empty state when no invoices', () => {
    wrap(
      <InvoicesDesktopTable invoices={[]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    expect(screen.getByTestId('empty-state')).toBeTruthy();
  });

  it('renders table headers', () => {
    wrap(
      <InvoicesDesktopTable invoices={[]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    expect(screen.getByText('Invoice #')).toBeTruthy();
    expect(screen.getByText('Student')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
  });

  it('renders invoice rows', () => {
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    expect(screen.getAllByTestId('invoice-row').length).toBe(1);
  });

  it('displays invoice number in row', () => {
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    expect(screen.getByText('INV-001')).toBeTruthy();
  });

  it('formats the live desktop-table amounts in the invoice currency', () => {
    wrap(
      <InvoicesDesktopTable
        invoices={[{ ...sampleInvoice, currency: 'ZAR' }]}
        onDelete={vi.fn()}
        onView={vi.fn()}
        onDownload={vi.fn()}
        onMpesaPayment={vi.fn()}
        onStripePayment={vi.fn()}
      />
    );

    const preserveLocaleSpacing = { normalizer: (text: string) => text };
    expect(screen.getByText(formatCurrency(10000, 'ZAR'), preserveLocaleSpacing)).toBeTruthy();
    expect(screen.getByText(formatCurrency(4000, 'ZAR'), preserveLocaleSpacing)).toBeTruthy();
    expect(screen.getByText(formatCurrency(6000, 'ZAR'), preserveLocaleSpacing)).toBeTruthy();
  });

  it('derives a cent-exact balance from Decimal wire strings', () => {
    wrap(
      <InvoicesDesktopTable
        invoices={[{
          ...sampleInvoice,
          total_amount: '2000.82',
          paid_amount: '128.00',
          currency: 'KES',
        }]}
        onDelete={vi.fn()}
        onView={vi.fn()}
        onDownload={vi.fn()}
        onMpesaPayment={vi.fn()}
        onStripePayment={vi.fn()}
      />
    );

    const preserveLocaleSpacing = { normalizer: (text: string) => text };
    expect(
      screen.getByText(formatCurrency(1872.82, 'KES'), preserveLocaleSpacing),
    ).toBeTruthy();
    expect(screen.getByTestId('pay-with-card-button')).toBeTruthy();
  });

  it('calls onView when view button clicked', () => {
    const onView = vi.fn();
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={vi.fn()} onView={onView} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    fireEvent.click(screen.getByLabelText('View invoice'));
    expect(onView).toHaveBeenCalledWith('inv-1');
  });

  it('calls onDelete when delete button clicked', () => {
    const onDelete = vi.fn();
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={onDelete} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    fireEvent.click(screen.getByLabelText('Delete invoice'));
    expect(onDelete).toHaveBeenCalledWith('inv-1');
  });

  it('calls onDownload when download button clicked', () => {
    const onDownload = vi.fn();
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={vi.fn()} onView={vi.fn()} onDownload={onDownload} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    fireEvent.click(screen.getByLabelText('Download invoice'));
    expect(onDownload).toHaveBeenCalledWith('inv-1');
  });

  it('shows M-Pesa button for unpaid invoice with balance', () => {
    const onMpesa = vi.fn();
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={onMpesa} onStripePayment={vi.fn()} />
    );
    fireEvent.click(screen.getByTestId('pay-with-mpesa-button'));
    expect(onMpesa).toHaveBeenCalledWith(sampleInvoice);
  });

  it('shows card button for unpaid invoice with balance', () => {
    const onStripe = vi.fn();
    wrap(
      <InvoicesDesktopTable invoices={[sampleInvoice]} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={onStripe} />
    );
    fireEvent.click(screen.getByTestId('pay-with-card-button'));
    expect(onStripe).toHaveBeenCalledWith(sampleInvoice);
  });

  it('gates off payment actions when paid_amount leaves no balance', () => {
    // A non-terminal status makes the zero remainder—not the status—the only
    // reason duplicate M-Pesa/Card actions stay hidden on a settled row.
    wrap(
      <InvoicesDesktopTable
        invoices={[{ ...sampleInvoice, total_amount: 50000, paid_amount: 50000, status: 'partial' }]}
        onDelete={vi.fn()}
        onView={vi.fn()}
        onDownload={vi.fn()}
        onMpesaPayment={vi.fn()}
        onStripePayment={vi.fn()}
      />
    );

    expect(screen.getByText('KSh 0')).toBeTruthy();
    expect(screen.queryByTestId('pay-with-mpesa-button')).toBeNull();
    expect(screen.queryByTestId('pay-with-card-button')).toBeNull();
  });

  it('renders multiple rows', () => {
    const invoices = [
      sampleInvoice,
      { ...sampleInvoice, id: 'inv-2', invoice_number: 'INV-002' },
    ];
    wrap(
      <InvoicesDesktopTable invoices={invoices} onDelete={vi.fn()} onView={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />
    );
    expect(screen.getAllByTestId('invoice-row').length).toBe(2);
  });
});
