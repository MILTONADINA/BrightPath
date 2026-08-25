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
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
}));

vi.mock('@mui/icons-material/CreditCard', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Download', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Smartphone', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <svg /> }));

import { InvoiceDesktopRow } from '@/components/finance/InvoiceDesktopRow';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter><table><tbody>{ui}</tbody></table></MemoryRouter></QueryClientProvider>
);

const baseInvoice = {
  id: 'inv-1',
  invoice_number: 'INV-001',
  student_id: 'stu-1',
  total_amount: '10000.00',
  amount_paid: '4000.00',
  currency: 'KES',
  status: 'pending',
  due_date: '2026-03-01',
  students: { first_name: 'Alice', last_name: 'Wanjiku', admission_number: 'ADM001' },
};

describe('InvoiceDesktopRow', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('displays invoice number', () => {
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByText('INV-001')).toBeTruthy();
  });

  it('displays student name', () => {
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByText(/Alice/)).toBeTruthy();
    expect(screen.getByText(/Wanjiku/)).toBeTruthy();
  });

  it('displays total amount', () => {
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByText('KSh 10,000')).toBeTruthy();
  });

  it('displays paid amount', () => {
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByText('KSh 4,000')).toBeTruthy();
  });

  it('formats reusable desktop-row amounts in the invoice currency', () => {
    wrap(
      <InvoiceDesktopRow
        invoice={{ ...baseInvoice, currency: 'GHS' }}
        onView={vi.fn()}
        onDelete={vi.fn()}
        onDownload={vi.fn()}
      />
    );

    expect(screen.getByText('GH₵ 10,000')).toBeTruthy();
    expect(screen.getByText('GH₵ 4,000')).toBeTruthy();
    expect(screen.getByText('GH₵ 6,000')).toBeTruthy();
  });

  it('calls onView when view button clicked', () => {
    const onView = vi.fn();
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={onView} onDelete={vi.fn()} onDownload={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('View invoice'));
    expect(onView).toHaveBeenCalledWith('inv-1');
  });

  it('calls onDelete when delete button clicked', () => {
    const onDelete = vi.fn();
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={onDelete} onDownload={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('Delete invoice'));
    expect(onDelete).toHaveBeenCalledWith('inv-1');
  });

  it('calls onDownload when download button clicked', () => {
    const onDownload = vi.fn();
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={onDownload} />);
    fireEvent.click(screen.getByLabelText('Download invoice'));
    expect(onDownload).toHaveBeenCalledWith('inv-1');
  });

  it('shows M-Pesa button when balance > 0 and not paid', () => {
    const onMpesa = vi.fn();
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} onMpesaPayment={onMpesa} />);
    expect(screen.getByTestId('pay-with-mpesa-button')).toBeTruthy();
  });

  it('shows card button when balance > 0 and not paid', () => {
    const onStripe = vi.fn();
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} onStripePayment={onStripe} />);
    expect(screen.getByTestId('pay-with-card-button')).toBeTruthy();
  });

  it('does not show payment buttons when invoice is paid', () => {
    const paid = { ...baseInvoice, status: 'paid', amount_paid: '10000.00' };
    wrap(<InvoiceDesktopRow invoice={paid} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} onMpesaPayment={vi.fn()} onStripePayment={vi.fn()} />);
    expect(screen.queryByTestId('pay-with-mpesa-button')).toBeNull();
  });

  it('shows dash when due_date is null', () => {
    const noDue = { ...baseInvoice, due_date: null };
    wrap(<InvoiceDesktopRow invoice={noDue} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('renders status badge', () => {
    wrap(<InvoiceDesktopRow invoice={baseInvoice} onView={vi.fn()} onDelete={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByTestId('badge')).toBeTruthy();
  });
});
